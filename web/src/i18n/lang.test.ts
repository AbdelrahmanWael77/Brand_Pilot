import { test, expect, beforeEach } from 'vitest';
import { pick, applyDocumentLang, loadPrefs, savePrefs } from './lang.ts';

beforeEach(() => localStorage.clear());

test('pick: Arabic only when lang is ar and text is given', () => {
  expect(pick('ar', 'Home', 'الرئيسية')).toBe('الرئيسية');
  expect(pick('ar', 'Home')).toBe('Home');
  expect(pick('ar', 'Home', '')).toBe('Home');
  expect(pick('en', 'Home', 'الرئيسية')).toBe('Home');
});

test('applyDocumentLang sets dir and lang', () => {
  applyDocumentLang('ar');
  expect(document.documentElement.dir).toBe('rtl');
  expect(document.documentElement.lang).toBe('ar');
  applyDocumentLang('en');
  expect(document.documentElement.dir).toBe('ltr');
  expect(document.documentElement.lang).toBe('en');
});

test('loadPrefs falls back to the old page language key', () => {
  localStorage.setItem('brandpilot.lang', 'ar');
  expect(loadPrefs()).toEqual({ lang: 'ar', active: '', range: '28', gdOpen: false });
});

test('loadPrefs defaults to English with no saved prefs, and ignores a broken value', () => {
  expect(loadPrefs()).toEqual({ lang: 'en', active: '', range: '28', gdOpen: false });
  localStorage.setItem('brandpilot.app.v1', '{not json');
  expect(loadPrefs()).toEqual({ lang: 'en', active: '', range: '28', gdOpen: false });
});

test('savePrefs then loadPrefs round-trips', () => {
  savePrefs({ lang: 'ar', active: 'c1', range: '90', gdOpen: true });
  expect(JSON.parse(localStorage.getItem('brandpilot.app.v1')!)).toEqual({ lang: 'ar', active: 'c1', range: '90', gdOpen: true });
  expect(loadPrefs()).toEqual({ lang: 'ar', active: 'c1', range: '90', gdOpen: true });
});
