import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadJson } from '../src/load';

const respond = (body: unknown, init: ResponseInit = {}) =>
  vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), init)));

describe('loadJson', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the parsed file', async () => {
    vi.stubGlobal('fetch', respond({ type: 'FeatureCollection', features: [] }));
    await expect(loadJson('data/x.geojson')).resolves.toEqual({ type: 'FeatureCollection', features: [] });
  });

  it('rejects, naming the file and status, when the server answers with an error', async () => {
    vi.stubGlobal('fetch', respond({}, { status: 404, statusText: 'Not Found' }));
    await expect(loadJson('data/villages.json')).rejects.toThrow('data/villages.json: HTTP 404');
  });

  it('rejects, naming the file, when the body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('<!doctype html>'))),
    );
    await expect(loadJson('data/villages.json')).rejects.toThrow('data/villages.json');
  });
});
