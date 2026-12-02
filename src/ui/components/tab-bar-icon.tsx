import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface TabBarIconProps {
  name: IconName;
  color: ColorValue;
  size: number;
}

/**
 * Ícone das abas. A barra tipa `color` como ColorValue (pode ser número ou nulo), mas o tema
 * sempre entrega strings; o ícone aceita só string/cor nativa.
 */
export function TabBarIcon({ name, color, size }: TabBarIconProps) {
  const iconColor = typeof color === 'string' ? color : undefined;
  return <MaterialCommunityIcons name={name} color={iconColor} size={size} />;
}
