import {getLang, initializeLanguage, t} from '../../src/i18n';
import {prepareProjectCopyLocale} from '../../src/i18n/project-copy';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {PreviewApp} from './PreviewApp';
import './style.css';
import { resolveStoryForgeTheme } from '../../src/lib/theme-bootstrap';
// The design preview can read appearance preferences, but must never persist data.
document.documentElement.setAttribute('data-theme', resolveStoryForgeTheme(localStorage.getItem('storyforge-theme')));
async function startPreview(){
  initializeLanguage();
  await prepareProjectCopyLocale(getLang());
  createRoot(document.getElementById('root')!).render(<React.StrictMode><PreviewApp/></React.StrictMode>);
}
void startPreview().catch(()=>{document.getElementById('root')!.textContent=t('common.unavailable')});
