import assert from 'node:assert/strict';
import test from 'node:test';
import { readThemePaper, criticalStyle, checkSiteTheme } from '../../scripts/site-theme.mjs';

const colors = { light: '#f4f3ef', dark: '#141414' };
const meta = (mode, value) => `<meta name="theme-color" media="(prefers-color-scheme: ${mode})" content="${value}">`;
const page = ({ style = `<style>${criticalStyle(colors)}</style>`, light = meta('light', colors.light),
  dark = meta('dark', colors.dark), extra = '' } = {}) => `<!doctype html><html><head>${style}${light}${dark}${extra}</head><body></body></html>`;
const check = (html, path = '/index.html', stubs = new Set()) =>
  checkSiteTheme([['/404.html', page()], [path, html]], stubs, colors);

test('validated redirects are excluded; a refresh tag on a real route is not', () => {
  const redirect = '<html><head><meta http-equiv="refresh" content="0; URL=/games/"></head></html>';
  assert.deepEqual(check(redirect, '/games.html', new Set(['/games.html'])), { pages: 1, inline: 1, custom: 0 });
  assert.throws(() => check(redirect, '/games/index.html'), /games\/index\.html: expected one canonical/);
});
test('reject missing or changed inline style even if the old marker vanished and both metas drift', () => {
  assert.throws(() => check(page({ style: '' })), /index\.html: expected one canonical/);
  const altered = criticalStyle(colors).replace(colors.light, '#ffffff');
  assert.throws(() => check(page({style: `<style>${altered}</style>`, light: meta('light','#ffffff'), dark: meta('dark','#000000')})),
    /index\.html: expected one canonical/);
});
test('reject missing, wrong or ambiguous theme metadata even on a styled page', () => {
  assert.throws(() => check(page({dark: ''})), /theme-color for .*dark.*found 0/);
  assert.throws(() => check(page({light: meta('light','#ffffff')})), /theme-color for .*light.*must be/);
  assert.throws(() => check(page({extra: meta('dark',colors.dark)})), /theme-color for .*dark.*found 2/);
  assert.throws(() => check(page({dark: `<!--${meta('dark',colors.dark)}-->`})), /theme-color for .*dark.*found 0/);
});
test('Nối Linh Thú custom bootstrap is checked without enforcing a different visual theme', () => {
  const path = '/games/noi-linh-thu.html';
  const custom = '<script>var tobiriftTheme = "dark"; document.documentElement.dataset.theme = tobiriftTheme;</script>';
  assert.deepEqual(check(page({style:custom, dark: meta('dark','#15191d')}), path), { pages: 2, inline: 1, custom: 1 });
  assert.throws(() => check(page({style:'',dark:meta('dark','#15191d')}), path), /custom dark theme bootstrap/);
  assert.throws(() => check(page({style:custom}), path), /must be #15191d/);
});
test('shared paper values come from base.css, including both dark modes', () => {
  const css = `:root { --paper: ${colors.light}; }
[data-theme="dark"] { --paper: ${colors.dark}; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --paper: ${colors.dark}; } }`;
  assert.deepEqual(readThemePaper(css), colors);
  assert.throws(() => readThemePaper(css.replace(/#141414(?=; } \})/, '#15191d')), /automatic and explicit/);
});
