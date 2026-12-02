import { t } from '@/i18n';
import { ScreenPlaceholder } from '@/ui/components/screen-placeholder';

export default function NutrientsScreen() {
  return (
    <ScreenPlaceholder
      title={t.tabs.nutrients}
      description={t.placeholders.nutrients}
      icon="food-apple-outline"
    />
  );
}
