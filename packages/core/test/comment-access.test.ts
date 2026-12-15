import { describe, expect, it } from 'vitest';
import { COMMENT_SCOPES, META_LOGIN_SCOPES, commentAccess } from '../src/meta.js';

/**
 * Кому предлагать комментарии при подключении страницы.
 *
 * Личку Meta одобрила раньше комментариев. Человек без роли в
 * приложении получает при входе только одобренное, и канал
 * комментариев, заведённый ему, был бы мёртвым с первой минуты.
 */

const reply = (granted: string[], declined: string[] = []) => ({
  data: [
    ...granted.map((permission) => ({ permission, status: 'granted' })),
    ...declined.map((permission) => ({ permission, status: 'declined' })),
  ],
});

/** То, что Meta одобрила вторым запросом: личка без комментариев. */
const APPROVED = [
  'pages_show_list',
  'pages_messaging',
  'pages_manage_metadata',
  'pages_read_engagement',
  'business_management',
  'instagram_basic',
  'instagram_manage_messages',
];

describe('доступ к комментариям', () => {
  it('одобренного набора для комментариев не хватает', () => {
    expect(commentAccess(reply(APPROVED))).toEqual({ page: false, instagram: false });
  });

  it('полный набор открывает оба вида', () => {
    expect(commentAccess(reply(META_LOGIN_SCOPES))).toEqual({ page: true, instagram: true });
  });

  it('комментарии страницы требуют и чтения, и ответа', () => {
    // Читать без права отвечать — это лента, на которую нельзя ответить.
    expect(commentAccess(reply([...APPROVED, 'pages_read_user_content'])).page).toBe(false);
    expect(commentAccess(reply([...APPROVED, 'pages_manage_engagement'])).page).toBe(false);
    expect(commentAccess(reply([...APPROVED, ...COMMENT_SCOPES.page]))).toEqual({
      page: true,
      instagram: false,
    });
  });

  it('снятая на экране входа галочка — это отказ', () => {
    expect(commentAccess(reply(APPROVED, ['instagram_manage_comments'])).instagram).toBe(false);
  });

  it('непонятный ответ значит «не выдано»', () => {
    for (const bad of [null, undefined, {}, { data: 'x' }, { data: [null, 1, { permission: 5 }] }]) {
      expect(commentAccess(bad)).toEqual({ page: false, instagram: false });
    }
  });

  it('всё, что нужно комментариям, мы при входе просим', () => {
    for (const p of [...COMMENT_SCOPES.page, ...COMMENT_SCOPES.instagram]) {
      expect(META_LOGIN_SCOPES).toContain(p);
    }
  });
});
