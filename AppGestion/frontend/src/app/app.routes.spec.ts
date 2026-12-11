import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';

describe('public budget route', () => {
  it('is registered outside the authenticated route group', () => {
    const route = routes.find(candidate => candidate.path === 'p/:token');
    expect(route).toBeDefined();
    expect(route?.canActivate).toBeUndefined();
    expect(route?.loadComponent).toBeTypeOf('function');
  });
});

describe('authenticated shell route', () => {
  it('renders the app shell as the parent of dashboard and the other private pages', () => {
    const shell = routes.find(candidate => candidate.canActivate?.length && candidate.children?.length);
    expect(shell?.loadComponent).toBeTypeOf('function');
    expect(shell?.children?.some(child => child.path === 'dashboard')).toBe(true);
    expect(shell?.children?.some(child => child.path === 'login')).toBe(false);
  });
});
