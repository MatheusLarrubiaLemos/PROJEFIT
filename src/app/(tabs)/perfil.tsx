import { DevPanel } from '@/features/dev/dev-panel';
import { t } from '@/i18n';
import { ScreenPlaceholder } from '@/ui/components/screen-placeholder';

export default function ProfileScreen() {
  return (
    <ScreenPlaceholder
      title={t.tabs.profile}
      description={t.placeholders.profile}
      icon="account-circle-outline">
      {__DEV__ ? <DevPanel /> : null}
    </ScreenPlaceholder>
  );
}
