// path: backend/src/modules/catalog/domain/catalog-badge.helper.ts
import { CredentialType } from '@prisma/client';

export interface LicenseBadgeInfo {
  verified: boolean;
  licenseType: CredentialType | null;
  shortLabel: 'Адвокат' | 'Юридические услуги' | null;
  badgeText: string | null;
}

export function resolveLicenseBadge(
  approvedCredentialTypes: CredentialType[],
): LicenseBadgeInfo {
  if (approvedCredentialTypes.includes('ADVOCATE_LICENSE')) {
    return {
      verified: true,
      licenseType: 'ADVOCATE_LICENSE',
      shortLabel: 'Адвокат',
      badgeText: 'Лицензия проверена · Адвокат',
    };
  }

  if (approvedCredentialTypes.includes('LEGAL_SERVICES_LICENSE')) {
    return {
      verified: true,
      licenseType: 'LEGAL_SERVICES_LICENSE',
      shortLabel: 'Юридические услуги',
      badgeText: 'Лицензия проверена · Юридические услуги',
    };
  }

  return {
    verified: false,
    licenseType: null,
    shortLabel: null,
    badgeText: null,
  };
}

export const RATING_EXPLANATION =
  'Только отзывы по делам, завершённым на платформе';

export const CATALOG_DISCLAIMER =
  'Каталог носит справочный характер. Платформа не оказывает юридических услуг и не отвечает за их качество';
