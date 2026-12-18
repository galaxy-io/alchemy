import type { FC } from "react";

import Text, { TextSize, type TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

interface MonoTextProps {
  value: string;
  variant?: TextVariant;
}

const MonoText: FC<MonoTextProps> = ({ value, variant }) => (
  <Text size={TextSize.BODY_MD} family={FontFamily.MONO} variant={variant} isTabular lineClamp={1}>
    {value}
  </Text>
);

export default MonoText;
