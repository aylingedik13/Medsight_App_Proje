import {
  SCHOLARSHIP_SCHEMA_VERSION,
  publishScholarshipProviders,
  scholarshipListQuerySchema,
  viewScholarshipProvider,
  type ScholarshipProviderRecord,
} from '@medsight/shared';
import type { IdentityService } from '../identity/service.ts';

export function createScholarshipService(deps: {
  identity: IdentityService;
  catalog?: readonly unknown[];
}) {
  const catalog: ScholarshipProviderRecord[] = publishScholarshipProviders(deps.catalog);

  return {
    list(accessToken: string | undefined, query: unknown) {
      deps.identity.requireUser(accessToken);
      const parsed = scholarshipListQuerySchema.parse(query ?? {});
      const locale = parsed.locale ?? 'tr';
      return {
        schema_version: SCHOLARSHIP_SCHEMA_VERSION,
        items: catalog.map((item) => viewScholarshipProvider(item, locale)),
      };
    },
  };
}

export type ScholarshipService = ReturnType<typeof createScholarshipService>;
