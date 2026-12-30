import { describe, expect, it } from 'vitest';
import { compareSemver, formatFileSize, parseGitHubRelease } from '../utils/updater';

describe('updater', () => {
  it('compares semantic versions accurately', () => {
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('v1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.1.0')).toBe(1);
    expect(compareSemver('1.1.0', '1.2.0')).toBe(1);
    expect(compareSemver('1.1.0', '1.0.9')).toBe(-1);
    expect(compareSemver('1.9.0', '1.10.0')).toBe(1);
    expect(compareSemver('1.1.0', '2.0.0')).toBe(1);
    expect(compareSemver('1.1', '1.1.1')).toBe(1);
  });

  it('parses GitHub Release payload and finds APK asset', () => {
    const raw = {
      tag_name: 'v1.2.0',
      name: 'ClassGrid v1.2.0',
      body: '新增自动更新功能',
      published_at: '2026-12-31T02:30:00Z',
      html_url: 'https://github.com/ShibainuQAQ/ClassGrid/releases/tag/v1.2.0',
      assets: [
        {
          name: 'checksums.txt',
          browser_download_url: 'https://github.com/ShibainuQAQ/ClassGrid/releases/download/v1.2.0/checksums.txt',
          size: 128,
        },
        {
          name: 'ClassGrid-v1.2.0.apk',
          browser_download_url: 'https://github.com/ShibainuQAQ/ClassGrid/releases/download/v1.2.0/ClassGrid-v1.2.0.apk',
          size: 5242880,
        },
      ],
    };

    const parsed = parseGitHubRelease(raw, '1.1.0');
    expect(parsed.hasUpdate).toBe(true);
    expect(parsed.latestVersion).toBe('1.2.0');
    expect(parsed.tagName).toBe('v1.2.0');
    expect(parsed.apkAsset?.name).toBe('ClassGrid-v1.2.0.apk');
    expect(parsed.apkAsset?.size).toBe(5242880);

    const upToDate = parseGitHubRelease(raw, '1.2.0');
    expect(upToDate.hasUpdate).toBe(false);
  });

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.00 MB');
  });
});
