import {
  BRANCH_SCHEMA_VERSION,
  branchAdminUpdateSchema,
  branchCategories,
  branchSuggestSchema,
  branchSuggestionReviewSchema,
  isActiveBranchId,
  listActiveBranches,
  seedBranchCatalog,
  slugifyBranchId,
  type BranchCategory,
  type BranchRecord,
  type BranchSuggestion,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import { AuthError, type IdentityService } from '../identity/service.ts';

export type BranchService = ReturnType<typeof createBranchService>;

export function createBranchService(identity: IdentityService) {
  const branches: BranchRecord[] = seedBranchCatalog.map((item) => ({ ...item }));
  const suggestions: BranchSuggestion[] = [];

  function requireAdmin(accessToken: string | undefined) {
    const { user } = identity.requireUser(accessToken);
    if (user.role !== 'admin') {
      throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
    }
    if (!user.totpEnabled) {
      throw new AuthError('Admin için 2FA zorunlu', 403);
    }
    return user;
  }

  function uniqueId(base: string): string {
    if (!branches.some((item) => item.id === base)) return base;
    let index = 2;
    while (branches.some((item) => item.id === `${base}_${index}`)) {
      index += 1;
    }
    return `${base}_${index}`;
  }

  return {
    catalog(): BranchRecord[] {
      return branches.map((item) => ({ ...item }));
    },
    isActive(id: string): boolean {
      return isActiveBranchId(branches, id);
    },
    list(includeInactive = false) {
      return {
        schema_version: BRANCH_SCHEMA_VERSION,
        categories: [...branchCategories],
        branches: includeInactive ? branches.map((item) => ({ ...item })) : listActiveBranches(branches),
      };
    },
    suggest(accessToken: string | undefined, body: unknown) {
      const parsed = branchSuggestSchema.parse(body);
      let ownerId: string | null = null;
      if (accessToken) {
        ownerId = identity.requireUser(accessToken).user.id;
      }
      const suggestion: BranchSuggestion = {
        schema_version: BRANCH_SCHEMA_VERSION,
        id: randomUUID(),
        name: parsed.name,
        category: parsed.category,
        status: 'inceleme_bekliyor',
        ownerId,
      };
      suggestions.push(suggestion);
      return suggestion;
    },
    listSuggestions(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return {
        schema_version: BRANCH_SCHEMA_VERSION,
        suggestions: suggestions.filter((item) => item.status === 'inceleme_bekliyor'),
      };
    },
    reviewSuggestion(accessToken: string | undefined, body: unknown) {
      requireAdmin(accessToken);
      const parsed = branchSuggestionReviewSchema.parse(body);
      const suggestion = suggestions.find((item) => item.id === parsed.suggestionId);
      if (!suggestion) throw new AuthError('Öneri bulunamadı', 404);
      suggestion.status = parsed.decision;
      if (parsed.decision === 'onayli') {
        const id = uniqueId(slugifyBranchId(suggestion.name));
        branches.push({
          id,
          nameTr: suggestion.name,
          nameEn: suggestion.name,
          category: suggestion.category,
          active: true,
        });
        return { schema_version: BRANCH_SCHEMA_VERSION, suggestion, branchId: id };
      }
      return { schema_version: BRANCH_SCHEMA_VERSION, suggestion };
    },
    updateBranch(accessToken: string | undefined, id: string, body: unknown) {
      requireAdmin(accessToken);
      const parsed = branchAdminUpdateSchema.parse(body);
      const branch = branches.find((item) => item.id === id);
      if (!branch) throw new AuthError('Branş bulunamadı', 404);
      if (parsed.nameTr) branch.nameTr = parsed.nameTr;
      if (parsed.nameEn) branch.nameEn = parsed.nameEn;
      if (parsed.category) branch.category = parsed.category as BranchCategory;
      if (parsed.active !== undefined) branch.active = parsed.active;
      return { schema_version: BRANCH_SCHEMA_VERSION, branch: { ...branch } };
    },
  };
}
