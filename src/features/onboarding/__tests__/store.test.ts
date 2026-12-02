import { EMPTY_DRAFT, useOnboarding } from '../store';

beforeEach(() => useOnboarding.getState().reset());

describe('rascunho do onboarding', () => {
  it('trocar o sexo apaga a resposta de gestação (a pergunta volta em branco)', () => {
    const { update } = useOnboarding.getState();
    update({ sex: 'male' });
    update({ pregnantOrLactating: false }); // "Homem" segue com "não"
    update({ sex: 'female' });
    expect(useOnboarding.getState().draft.pregnantOrLactating).toBeNull();
  });

  it('manter o sexo (ou mudar outros campos) preserva a resposta', () => {
    const { update } = useOnboarding.getState();
    update({ sex: 'female' });
    update({ pregnantOrLactating: true });
    update({ sex: 'female', heightCm: '165' });
    expect(useOnboarding.getState().draft.pregnantOrLactating).toBe(true);
    update({ sex: 'male', pregnantOrLactating: false });
    expect(useOnboarding.getState().draft.pregnantOrLactating).toBe(false);
  });

  it('reset volta ao rascunho vazio', () => {
    useOnboarding.getState().update({ sex: 'male', weightKg: '90' });
    useOnboarding.getState().reset();
    expect(useOnboarding.getState().draft).toEqual(EMPTY_DRAFT);
  });
});
