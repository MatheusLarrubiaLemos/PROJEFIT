import { onboardingStep } from '../steps';

describe('numeração das etapas do onboarding (§8.2)', () => {
  it('7 etapas para mulheres (e antes de escolher o sexo)', () => {
    expect(onboardingStep('welcome', null)).toEqual({ step: 1, total: 7 });
    expect(onboardingStep('pregnancy', 'female')).toEqual({ step: 3, total: 7 });
    expect(onboardingStep('activity', 'female')).toEqual({ step: 4, total: 7 });
    expect(onboardingStep('consent', 'female')).toEqual({ step: 7, total: 7 });
  });

  it('6 etapas para homens, sem buraco na numeração', () => {
    expect(onboardingStep('personal', 'male')).toEqual({ step: 2, total: 6 });
    expect(onboardingStep('activity', 'male')).toEqual({ step: 3, total: 6 });
    expect(onboardingStep('consent', 'male')).toEqual({ step: 6, total: 6 });
  });
});
