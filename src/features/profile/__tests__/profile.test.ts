import { DEFAULT_MEALS_CONFIG } from '@/core/meals';
import { getProfile, saveProfile } from '@/db/repositories/profile';
import { addWeight, listWeights } from '@/db/repositories/weights';
import { createTestDb } from '@/db/testing/test-db';
import { completeOnboarding } from '@/features/onboarding/complete';
import { t } from '@/i18n';
import { macroColors } from '@/ui/theme';

import { profileEditSchema, type ProfileEditValues } from '../edit-schema';
import { targetMacroSlices } from '../macro-slices';
import { toProfileInput, toWeeklyRate } from '../profile-input';
import { saveProfileEdit } from '../save-profile-edit';

const TODAY = '2026-12-02';
const base: ProfileEditValues = {
  sex: 'male',
  birthDate: '01/06/1996',
  heightCm: '180',
  weightKg: '90',
  activityLevel: 'low_active',
  pregnantOrLactating: false,
  goal: 'lose',
  targetWeightKg: '80',
  weeklyRateKg: 0.5,
};

describe('conversões do perfil', () => {
  it('ritmo do banco → ritmo oferecido', () => {
    expect(toWeeklyRate(0.75)).toBe(0.75);
    expect(toWeeklyRate(0.6)).toBe(0.5);
  });

  it('linha do banco → entrada do motor', async () => {
    const db = await createTestDb();
    const row = saveProfile(db, {
      sex: 'female',
      birthDate: '1981-01-01',
      heightCm: 165,
      activityLevel: 'inactive',
      goal: 'lose',
      targetWeightKg: 65,
      weeklyRateKg: 0.5,
      mealsConfig: DEFAULT_MEALS_CONFIG,
    });
    expect(toProfileInput(row)).toEqual({
      sex: 'female',
      birthDate: '1981-01-01',
      heightCm: 165,
      activityLevel: 'inactive',
      goal: 'lose',
      targetWeightKg: 65,
      weeklyRateKg: 0.5,
      energyMethod: 'eer2023',
      macroPreset: 'balanced',
      customMacros: null,
      pregnantOrLactating: false,
      maintenanceOverrideKcal: null,
      waterGoalMl: null,
    });
  });

  it('fatias da rosca da meta na ordem P → C → G', () => {
    const slices = targetMacroSlices(
      {
        proteinG: 159,
        carbsG: 287,
        fatG: 85,
        proteinFloorApplied: false,
        split: { proteinPct: 25, carbsPct: 45, fatPct: 30 },
      },
      macroColors.light,
    );
    expect(slices.map((s) => [s.label, s.detail, s.color])).toEqual([
      [t.macros.protein, '159 g · 25%', '#257de0'],
      [t.macros.carbs, '287 g · 45%', '#f47230'],
      [t.macros.fat, '85 g · 30%', '#00b894'],
    ]);
  });
});

describe('edição do perfil (react-hook-form + zod)', () => {
  it('válido → dados prontos para salvar; inválido → erro no campo', () => {
    const ok = profileEditSchema(TODAY).safeParse(base);
    expect(ok.success && ok.data.goal).toEqual({
      goal: 'lose',
      targetWeightKg: 80,
      weeklyRateKg: 0.5,
    });
    const badTarget = profileEditSchema(TODAY).safeParse({ ...base, targetWeightKg: '58' });
    expect(badTarget.success).toBe(false);
    expect(badTarget.error?.issues[0]).toMatchObject({
      path: ['targetWeightKg'],
      message: t.onboarding.errors.targetMin('60,0 kg'),
    });
    const badHeight = profileEditSchema(TODAY).safeParse({ ...base, heightCm: '20' });
    expect(badHeight.error?.issues[0]?.path).toEqual(['heightCm']);
  });

  it('salvar: atualiza o perfil e registra a pesagem de hoje só se o peso mudou', async () => {
    const db = await createTestDb();
    const parsed = profileEditSchema(TODAY).parse(base);
    completeOnboarding(
      db,
      {
        personal: parsed.personal,
        pregnantOrLactating: false,
        activityLevel: 'low_active',
        goal: parsed.goal,
        consentAt: '2026-12-01T10:00:00.000Z',
      },
      '2026-12-01',
    );
    saveProfileEdit(
      db,
      profileEditSchema(TODAY).parse({ ...base, activityLevel: 'active' }),
      TODAY,
    );
    expect(getProfile(db)?.activityLevel).toBe('active');
    expect(listWeights(db)).toHaveLength(1); // peso igual: nenhuma pesagem nova
    saveProfileEdit(db, profileEditSchema(TODAY).parse({ ...base, weightKg: '89,4' }), TODAY);
    expect(listWeights(db).map((w) => [w.date, w.weightKg])).toEqual([
      ['2026-12-01', 90],
      ['2026-12-02', 89.4],
    ]);
    saveProfileEdit(db, profileEditSchema(TODAY).parse({ ...base, weightKg: '89' }), TODAY);
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([90, 89]); // a de hoje é atualizada
    saveProfileEdit(db, profileEditSchema(TODAY).parse({ ...base, goal: 'maintain' }), TODAY);
    expect(getProfile(db)).toMatchObject({ goal: 'maintain', targetWeightKg: null });
  });

  it('sem pesagem anterior, cria a de hoje', async () => {
    const db = await createTestDb();
    saveProfile(db, {
      sex: 'male',
      birthDate: '1996-06-01',
      heightCm: 180,
      activityLevel: 'active',
      goal: 'maintain',
      mealsConfig: DEFAULT_MEALS_CONFIG,
    });
    saveProfileEdit(db, profileEditSchema(TODAY).parse(base), TODAY);
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([90]);
    addWeight(db, { date: '2026-12-03', weightKg: 88 });
    expect(listWeights(db)).toHaveLength(2);
  });
});
