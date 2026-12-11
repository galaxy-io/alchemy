import type { FC } from "react";

import Text, { TextSize } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

interface SandboxPagePanelValueProps {
  value: string;
}

const SandboxPagePanelValue: FC<SandboxPagePanelValueProps> = ({ value }) => (
  <Text size={TextSize.BODY_SM} family={FontFamily.MONO} lineClamp={1} shouldTooltipOnOverflow>
    {value}
  </Text>
);

export default SandboxPagePanelValue;
