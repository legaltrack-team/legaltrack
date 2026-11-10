// path: backend/src/common/policies/casl-ability.factory.spec.ts
import { CaslAbilityFactory, Action } from './casl-ability.factory';
import { UserRole } from '@prisma/client';

describe('CaslAbilityFactory', () => {
  let factory: CaslAbilityFactory;

  beforeEach(() => {
    factory = new CaslAbilityFactory();
  });

  const getSubject = (type: string, data: any) => ({ __type: type, ...data });

  it('CLIENT видит только свои дела', () => {
    const ability = factory.createForUser({ id: 'client-1', role: UserRole.CLIENT });

    const myCase = getSubject('Case', { clientId: 'client-1' });
    const otherCase = getSubject('Case', { clientId: 'client-2' });

    expect(ability.can(Action.Read, myCase)).toBe(true);
    expect(ability.can(Action.Update, myCase)).toBe(false); // Клиент не может редактировать[cite: 5]
    expect(ability.can(Action.Read, otherCase)).toBe(false); // Чужое дело недоступно[cite: 5]
  });

  it('FIRM_LAWYER обновляет только свои назначенные дела', () => {
    const ability = factory.createForUser({ id: 'lawyer-1', role: UserRole.FIRM_LAWYER, firmId: 'firm-1' });

    const assignedCase = getSubject('Case', { lawyerId: 'lawyer-1', firmId: 'firm-1' });
    const firmOtherCase = getSubject('Case', { lawyerId: 'lawyer-2', firmId: 'firm-1' });

    expect(ability.can(Action.Update, assignedCase)).toBe(true);
    expect(ability.can(Action.Update, firmOtherCase)).toBe(false); // Дело коллеги недоступно[cite: 5]
  });

  it('FIRM управляет делами всей конторы', () => {
    const ability = factory.createForUser({ id: 'firm-1', role: UserRole.FIRM });

    const firmCase = getSubject('Case', { firmId: 'firm-1', lawyerId: 'lawyer-2' });
    const otherFirmCase = getSubject('Case', { firmId: 'firm-2' });

    expect(ability.can(Action.Manage, firmCase)).toBe(true);
    expect(ability.can(Action.Manage, otherFirmCase)).toBe(false);
  });

  it('ADMIN имеет полный доступ', () => {
    const ability = factory.createForUser({ id: 'admin-1', role: UserRole.ADMIN });
    const anyCase = getSubject('Case', { clientId: 'client-99' });

    expect(ability.can(Action.Delete, anyCase)).toBe(true);
    expect(ability.can(Action.Manage, 'all')).toBe(true);
  });
});
