import Constants from 'expo-constants';
import { StyleSheet, Text } from 'react-native';

import { t } from '@/i18n';
import { Banner } from '@/ui/components/banner';
import { Card } from '@/ui/components/card';
import { Screen } from '@/ui/components/screen';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize } from '@/ui/theme';

/** Sobre e avisos (§8.8, LGPD §11): o que fica no aparelho, o que sai, licenças e a IA. */
export default function AboutScreen() {
  const colors = useTheme();
  const a = t.about;
  const text = (value: string, testID?: string) => (
    <Text key={value} style={[styles.text, { color: colors.text }]} testID={testID}>
      {value}
    </Text>
  );
  return (
    <Screen testID="about-screen">
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {a.version(Constants.expoConfig?.version ?? '')}
      </Text>
      {text(a.purpose)}
      <Card title={a.privacyTitle} testID="about-privacy">
        {text(a.stays)}
        {text(a.leavesAi)}
        {text(a.leavesBarcode)}
        {text(a.noTracking)}
        {text(a.rights)}
      </Card>
      <Card title={a.aiNoteTitle}>{text(a.aiNote)}</Card>
      <Card title={a.licensesTitle}>{t.methodology.databases.map((d) => text(`• ${d}`))}</Card>
      <Banner message={t.disclaimer} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: '700' },
  text: { fontSize: fontSize.small, lineHeight: 20 },
});
