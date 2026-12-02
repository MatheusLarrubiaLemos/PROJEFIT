import { t } from '@/i18n';
import { ScreenPlaceholder } from '@/ui/components/screen-placeholder';

export default function ProgressScreen() {
  return (
    <ScreenPlaceholder
      title={t.tabs.progress}
      description={t.placeholders.progress}
      icon="chart-line"
    />
  );
}
