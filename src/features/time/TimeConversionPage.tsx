import { SECTION_THEMES } from '@/lib/sectionThemes';
import { TimeIcon } from '@/components/brand/SectionIcons';
import { SectionHeaderBand } from '@/components/shared/SectionHeaderBand';
import { TimeConversionPad } from './TimeConversionPad';

export function TimeConversionPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 py-6 md:px-8 md:py-8">
      <SectionHeaderBand
        colorFrom="#5c3a21"
        colorTo="#462b18"
        title="Smart Notes"
        subtitle="Instant time zones, dates, math, calendars, and on-demand Local AI."
        fontClass={SECTION_THEMES.time.fontClass}
        icon={<TimeIcon inverted className="h-5 w-5" />}
      />

      <TimeConversionPad />
    </div>
  );
}
