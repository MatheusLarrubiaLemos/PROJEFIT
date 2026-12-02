import { t } from '@/i18n';
import { ScreenPlaceholder } from '@/ui/components/screen-placeholder';

export default function TodayScreen() {
  return (
    <ScreenPlaceholder
      title={t.tabs.today}
      description={t.placeholders.today}
      icon="silverware-fork-knife"
    />
  );
}
