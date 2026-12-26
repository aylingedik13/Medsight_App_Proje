import {
  anatomyMatchSchema,
  anatomySaveSchema,
  applyAnatomySave,
  defaultSceneState,
  getVerifiedModel,
  listVerifiedModels,
  matchVerifiedModel,
  type AnatomySceneState,
} from '@medsight/shared';
import type { IdentityService } from '../identity/service.ts';

export class AnatomyError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AnatomyError';
    this.status = status;
  }
}

type SavedScene = AnatomySceneState & { ownerId: string; savedAt: number };

export function createAnatomyService(identity: IdentityService) {
  const saves = new Map<string, SavedScene>();

  return {
    listScenes(accessToken: string | undefined) {
      identity.requireUser(accessToken);
      return {
        schema_version: 1,
        scenes: listVerifiedModels().map((model) => ({
          id: model.id,
          titleTr: model.titleTr,
          titleEn: model.titleEn,
          verified: model.verified,
          license: model.license,
          source: model.source,
          gltfAsset: model.gltfAsset,
        })),
      };
    },

    getScene(accessToken: string | undefined, id: string) {
      const { user } = identity.requireUser(accessToken);
      const model = getVerifiedModel(id);
      if (!model) {
        throw new AnatomyError('Doğrulanmış model yok', 404);
      }
      const saved = saves.get(`${user.id}:${id}`);
      return {
        schema_version: 1,
        model,
        state: saved ?? defaultSceneState(model),
      };
    },

    match(accessToken: string | undefined, body: unknown) {
      identity.requireUser(accessToken);
      const parsed = anatomyMatchSchema.parse(body);
      const result = matchVerifiedModel(parsed.query);
      return {
        schema_version: 1,
        reason: result.reason,
        modelId: result.model?.id ?? null,
        open3d: result.model !== null,
      };
    },

    save(accessToken: string | undefined, body: unknown) {
      const { user } = identity.requireUser(accessToken);
      const parsed = anatomySaveSchema.parse(body);
      const model = getVerifiedModel(parsed.modelId);
      if (!model) {
        throw new AnatomyError('Doğrulanmış model yok; uydurma 3D açılmaz', 404);
      }
      const state = applyAnatomySave(model, parsed);
      saves.set(`${user.id}:${model.id}`, { ...state, ownerId: user.id, savedAt: Date.now() });
      return { schema_version: 1, saved: true, state };
    },

    deleteByOwner(userId: string) {
      for (const key of saves.keys()) {
        if (key.startsWith(`${userId}:`)) {
          saves.delete(key);
        }
      }
    },
  };
}

export type AnatomyService = ReturnType<typeof createAnatomyService>;
