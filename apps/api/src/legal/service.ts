import {
  LEGAL_LAWYER_APPROVED,
  legalConsentSchema,
  legalTexts,
  SIGI_SCHEMA_VERSION,
  type LegalStatus,
} from '@medsight/shared';
import { AuthError, type IdentityService } from '../identity/service.ts';

export function createLegalService(identity: IdentityService) {
  const accepted = new Set<string>();

  function documents(locale: 'tr' | 'en') {
    return legalTexts[locale];
  }

  return {
    status(accessToken: string | undefined, locale: 'tr' | 'en'): LegalStatus {
      let acceptedFlag = false;
      if (accessToken) {
        try {
          const { user } = identity.requireUser(accessToken);
          acceptedFlag = accepted.has(user.id);
        } catch (error) {
          if (!(error instanceof AuthError)) {
            throw error;
          }
        }
      }
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        lawyerApproved: LEGAL_LAWYER_APPROVED,
        accepted: acceptedFlag,
        documents: documents(locale),
      };
    },
    accept(accessToken: string | undefined, body: unknown, locale: 'tr' | 'en'): LegalStatus {
      const { user } = identity.requireUser(accessToken);
      legalConsentSchema.parse(body);
      accepted.add(user.id);
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        lawyerApproved: LEGAL_LAWYER_APPROVED,
        accepted: true,
        documents: documents(locale),
      };
    },
    deleteByOwner(userId: string) {
      accepted.delete(userId);
    },
  };
}

export type LegalService = ReturnType<typeof createLegalService>;
