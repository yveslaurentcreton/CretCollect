import { useEffect, useState } from 'react';
import { api, type LookupService } from '../api';
import type { Language } from '../fields';
import { isInstalled, useInstallOffer } from '../install';
import { Chips } from '../parts/Chips';
import { Icon } from '../parts/Icon';
import { prefer, usePreferences } from '../preferences';
import { goBack } from '../router';
import { useStore } from '../store/store';
import { useLanguage, useTexts } from '../texts';

const documentation = 'https://yveslaurentcreton.github.io/CretCollect/';

export function SettingsScreen() {
  const t = useTexts();
  const { language, theme, hasSound } = usePreferences();
  const shown = useLanguage();
  const about = useStore((state) => state.about);
  const install = useInstallOffer();

  // A spreadsheet that writes 7,50 expects semicolons between the columns.
  const hasDecimalComma = (1.5).toLocaleString(navigator.language).includes(',');
  return (
    <div className="settings">
      <header className="screen-top">
        <button type="button" className="round only-phone" aria-label={t.back} onClick={() => goBack('/')}>
          <Icon name="back" />
        </button>
        <h1>{t.settings}</h1>
      </header>
      <section className="part">
        <h2>{t.language}</h2>
        <Chips<Language | 'auto'>
          label={t.language}
          options={[
            { value: 'auto', name: t.automatic },
            { value: 'nl', name: 'Nederlands' },
            { value: 'en', name: 'English' },
          ]}
          value={language ?? 'auto'}
          onChange={(value) => prefer({ language: value === 'auto' || value === null ? null : value })}
        />
      </section>
      <section className="part">
        <h2>{t.look}</h2>
        <Chips<'auto' | 'light' | 'dark'>
          label={t.look}
          options={[
            { value: 'auto', name: t.automatic },
            { value: 'light', name: t.lightLook },
            { value: 'dark', name: t.darkLook },
          ]}
          value={theme ?? 'auto'}
          onChange={(value) => prefer({ theme: value === 'auto' || value === null ? null : value })}
        />
      </section>
      <section className="part">
        <h2>{t.sound}</h2>
        <Chips<'on' | 'off'>
          label={t.sound}
          options={[
            { value: 'on', name: t.soundOn },
            { value: 'off', name: t.soundOff },
          ]}
          value={hasSound ? 'on' : 'off'}
          onChange={(value) => prefer({ hasSound: value === 'on' })}
        />
      </section>
      <section className="part">
        <h2>{t.lookups}</h2>
        <Lookups />
      </section>
      <section className="part">
        <h2>{t.onYourPhone}</h2>
        {isInstalled() ? <p>{t.isInstalled}</p> : window.isSecureContext ? <p>{t.installHow}</p> : <p>{t.installNeedsHttps}</p>}
        {install && (
          <button type="button" onClick={install}>
            {t.install}
          </button>
        )}
      </section>
      <section className="part">
        <h2>{t.download}</h2>
        <p>{t.downloadText}</p>
        <div className="chips">
          <a className="button" href={`/api/export/collection.csv${hasDecimalComma ? '?separator=;' : ''}`} download>
            {t.asTable}
          </a>
          <a className="button" href="/api/export/collection.json" download>
            {t.asFile}
          </a>
        </div>
      </section>
      <p className="footnote">
        {about && `${about.name} · ${t.version(about.version)} · `}
        <a href={documentation} target="_blank" rel="noreferrer" lang={shown}>
          {t.documentation}
        </a>
      </p>
    </div>
  );
}

function Lookups() {
  const t = useTexts();
  const [service, setService] = useState<LookupService | null>(null);
  useEffect(() => {
    let isCurrent = true;
    api.lookupService().then(
      (loaded) => isCurrent && setService(loaded),
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, []);
  if (service === null) {
    return <p>…</p>;
  }

  if (!service.isOn) {
    return <p>{t.lookupsOff}</p>;
  }

  return service.status === null ? (
    <p className="bad">{t.lookupsAway}</p>
  ) : (
    <>
      <p className={service.status.hasProvider ? 'good' : 'bad'}>{service.status.hasProvider ? t.lookupsReady(service.status.version) : t.lookupsNoProvider}</p>
      <p>{t.lookupsToday(service.status.lookupsToday, service.status.maximumPerDay)}</p>
    </>
  );
}
