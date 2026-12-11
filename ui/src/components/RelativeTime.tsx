import type { FC } from "react";

import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import Tooltip from "@galaxy-io/dls/tooltip/Tooltip";
import { EMPTY_VALUE, formatRelativeTime } from "@galaxy-io/dls/utils/format";

import { useNow } from "@/hooks/useNow";

import { RELATIVE_TIME_RECENT_LABEL, RELATIVE_TIME_TICK_INTERVAL } from "@/constants";

import { formatTimestamp } from "@/utils/format";

interface RelativeTimeProps {
  unixMillis: bigint;
}

const RelativeTime: FC<RelativeTimeProps> = ({ unixMillis }) => {
  const now = useNow(RELATIVE_TIME_TICK_INTERVAL);

  if (!unixMillis) {
    return (
      <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
        {EMPTY_VALUE}
      </Text>
    );
  }

  return (
    <Tooltip body={formatTimestamp(unixMillis)}>
      <Text size={TextSize.BODY_SM} lineClamp={1}>
        {now - Number(unixMillis) < RELATIVE_TIME_TICK_INTERVAL
          ? RELATIVE_TIME_RECENT_LABEL
          : formatRelativeTime(unixMillis, { now: new Date(now) })}
      </Text>
    </Tooltip>
  );
};

export default RelativeTime;
