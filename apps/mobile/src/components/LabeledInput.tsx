import { Text, TextInput, type TextInputProps } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

type Props = TextInputProps & { label: string };

/** A form label with a themed text input under it. */
const LabeledInput = ({ label, style, ...inputProps }: Props) => (
  <>
    <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, marginBottom: spacing.xs }}>{label}</Text>
    <TextInput
      placeholderTextColor={colors.textMuted}
      style={[{ backgroundColor: colors.inputBg, color: colors.textPrimary, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, marginBottom: spacing.md }, style]}
      {...inputProps}
    />
  </>
);

export default LabeledInput;
