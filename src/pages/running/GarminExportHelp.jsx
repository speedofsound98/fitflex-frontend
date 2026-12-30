// src/pages/running/GarminExportHelp.jsx — "Where do I find my files?" under the import drop zone.
// Three official ways to get activity files out of Garmin (steps checked Dec 2026; Garmin
// occasionally renames menus, hence the note at the end).
import React from 'react';
import { useTranslation } from 'react-i18next';
import { HelpCircle, ExternalLink, Footprints, Archive, Watch } from 'lucide-react';
import { Tag } from '../../components/ui';

const CONNECT_ACTIVITIES = 'https://connect.garmin.com/modern/activities';
const DATA_MANAGEMENT = 'https://www.garmin.com/account/datamanagement/';

function Ext({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="[overflow-wrap:anywhere] font-semibold text-brand-700 underline-offset-2 hover:underline">
      {children}<ExternalLink className="ms-0.5 inline h-3 w-3" aria-hidden="true" />
    </a>
  );
}

function Section({ Icon, title, best, children }) {
  return (
    <div className="rounded-xl bg-ink-50 p-4">
      <div className="flex flex-wrap items-center gap-2 font-bold text-ink-900">
        <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        {title}
        {best && <Tag tone="orange">{best}</Tag>}
      </div>
      <ol className="mt-2 ms-5 list-decimal space-y-1 text-sm text-ink-700">{children}</ol>
    </div>
  );
}

export default function GarminExportHelp() {
  const { t } = useTranslation();
  const k = (key, def) => t(`running.garmin.help.${key}`, def);
  return (
    <details className="group rounded-2xl border-2 border-ink-100 px-4 py-3 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold text-ink-800 hover:text-ink-900 list-none">
        <HelpCircle className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        {k('title', 'Where do I find my files in Garmin?')}
        <span className="ms-auto text-xs font-semibold text-ink-600 group-open:hidden">{k('show', 'Show steps')}</span>
      </summary>

      <div className="mt-3 space-y-3">
        <Section Icon={Archive} title={k('allTitle', 'Your whole running history')} best={k('best', 'Best for a first import')}>
          <li>{k('all1', 'Sign in at')} <Ext href={DATA_MANAGEMENT}>garmin.com/account/datamanagement</Ext>.</li>
          <li>{k('all2', 'Click "Export Your Data", then "Request Data Export".')}</li>
          <li>{k('all3', 'Garmin emails you a download link, usually within 48 hours (big accounts can take longer, up to 30 days). Check your spam folder.')}</li>
          <li>{k('all4', 'Drop the downloaded .zip here as it is. It is unpacked in your browser and only the runs are imported; duplicates are skipped.')}</li>
          <li>
            {k('all5', 'Got a folder instead of a .zip? Some computers unzip it for you. Your runs are in this folder inside it:')}
            <code dir="ltr" className="my-1 block w-fit max-w-full break-words rounded-lg bg-surface px-2 py-1 text-xs text-ink-900">DI_CONNECT / DI-Connect-Uploaded-Files</code>
            {k('all6', 'Drop all the .zip files from there (their names end in Part1, Part2 and so on). You don\'t need the other folders.')}
          </li>
        </Section>

        <Section Icon={Footprints} title={k('oneTitle', 'One run at a time')}>
          <li>{k('one1', 'Open')} <Ext href={CONNECT_ACTIVITIES}>connect.garmin.com → Activities</Ext> {k('one1b', 'and click the run.')}</li>
          <li>{k('one2', 'Click the gear icon (⚙) at the top right of the activity and choose "Export Original". You get a .zip with the .FIT file inside: drop it here as it is. "Export to GPX" or "Export to TCX" also work.')}</li>
          <li>{k('one3', 'The Garmin Connect phone app has no export option. Use the website (on a phone, in the browser).')}</li>
        </Section>

        <Section Icon={Watch} title={k('watchTitle', 'Straight from your watch')}>
          <li>{k('watch1', 'Connect the watch to your computer with its USB cable.')}</li>
          <li>{k('watch2', 'Open the GARMIN folder, then Activity, and drop the .fit files here.')}</li>
          <li>{k('watch3', 'On a Mac, newer watches may not show up in Finder. Use a file-transfer app such as OpenMTP.')}</li>
        </Section>

        <p className="text-xs text-ink-500">{k('note', 'Garmin sometimes renames its menus. If a step looks different, look for "Export" in the same place.')}</p>
      </div>
    </details>
  );
}
