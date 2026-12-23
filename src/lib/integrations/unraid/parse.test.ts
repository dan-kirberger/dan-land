import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatBytes, formatBytesPair, parseUnraidStatus } from "./parse.ts";
import type {
  UnraidOverviewResponse,
  UnraidTemperatureResponse,
} from "./types.ts";

describe("Unraid GraphQL response parser", () => {
  it("parses healthy array, CPU/RAM/cache, GPU devices, and sensor temps", () => {
    const overview: UnraidOverviewResponse = {
      info: {
        os: { hostname: "NAS-BOX" },
        versions: { core: { unraid: "7.2.0" } },
        cpu: { brand: "Intel Core i5-13500", cores: 14, threads: 20 },
        devices: {
          gpu: [
            {
              vendorname: "Intel Corporation",
              type: "Alder Lake-S GT1 [UHD Graphics 770] (rev 0c)",
              blacklisted: false,
            },
          ],
        },
      },
      metrics: {
        cpu: { percentTotal: 18.4 },
        memory: {
          total: String(64 * 1024 ** 3),
          used: String(40 * 1024 ** 3),
          active: String(16 * 1024 ** 3),
          available: String(48 * 1024 ** 3),
          percentTotal: 25.2,
        },
      },
      array: {
        state: "STARTED",
        capacity: {
          kilobytes: {
            total: String(32 * 1024 ** 3), // 32 TiB in KB
            used: String(16 * 1024 ** 3), // 16 TiB in KB
            free: String(16 * 1024 ** 3),
          },
        },
        parities: [
          {
            name: "parity",
            status: "DISK_OK",
            temp: 34,
            numErrors: "0",
            isSpinning: true,
          },
        ],
        disks: [
          {
            name: "disk1",
            status: "DISK_OK",
            temp: 36,
            fsSize: String(16 * 1024 ** 3),
            fsUsed: String(10 * 1024 ** 3),
            fsFree: String(6 * 1024 ** 3),
            numErrors: 0,
            isSpinning: true,
          },
          {
            name: "disk2",
            status: "DISK_OK",
            temp: null,
            fsSize: String(16 * 1024 ** 3),
            fsUsed: String(6 * 1024 ** 3),
            fsFree: String(10 * 1024 ** 3),
            numErrors: 0,
            isSpinning: false,
          },
        ],
        caches: [
          {
            name: "cache",
            status: "DISK_OK",
            temp: 41,
            fsSize: String(1000 * 1024 ** 2), // 1000 GiB in KB
            fsUsed: String(400 * 1024 ** 2),
            fsFree: String(600 * 1024 ** 2),
            numErrors: 0,
            isSpinning: true,
          },
        ],
        parityCheckStatus: {
          status: "COMPLETED",
          running: false,
          paused: false,
          progress: 100,
          errors: 0,
        },
      },
    };

    const temps: UnraidTemperatureResponse = {
      metrics: {
        temperature: {
          sensors: [
            {
              name: "Package id 0",
              type: "CPU_PACKAGE",
              current: { value: 49.2, unit: "CELSIUS" },
            },
            {
              name: "iGPU",
              type: "GPU",
              current: { value: 104, unit: "FAHRENHEIT" },
            },
          ],
        },
      },
    };

    const status = parseUnraidStatus(overview, temps);
    assert.equal(status.hostname, "NAS-BOX");
    assert.equal(status.version, "7.2.0");
    assert.equal(status.cpuPercent, 18);
    assert.equal(status.cpuTempC, 49);
    assert.equal(status.ramPercent, 25);
    assert.equal(status.arrayHealth, "started");
    assert.equal(status.arrayPercent, 50);
    assert.equal(status.cachePercent, 40);
    assert.equal(status.parityCheck, undefined);
    assert.equal(status.disks.length, 4);
    assert.equal(status.diskAlerts, 0);
    assert.equal(status.hottestDiskC, 41);
    assert.equal(status.spinningDisks, 3);
    assert.deepEqual(status.gpus, [
      {
        name: "Intel Alder Lake-S GT1 [UHD Graphics 770]",
        blacklisted: false,
        tempC: 40,
      },
    ]);
  });

  it("flags active parity checks and degraded/errored disks", () => {
    const runningParity = parseUnraidStatus({
      array: {
        state: "STARTED",
        parityCheckStatus: {
          status: "RUNNING",
          running: true,
          paused: false,
          progress: 42,
          speed: "185 MB/s",
          errors: 0,
        },
      },
    });
    assert.equal(runningParity.hostname, "Unraid");
    assert.equal(runningParity.arrayHealth, "parity");
    assert.equal(runningParity.parityCheck?.progress, 42);
    assert.equal(runningParity.parityCheck?.speed, "185 MB/s");

    const degraded = parseUnraidStatus({
      array: {
        state: "STARTED",
        disks: [
          {
            name: "disk1",
            status: "DISK_DSBL",
            numErrors: "3",
          },
          {
            name: "disk2",
            status: "DISK_NP",
          },
        ],
      },
    });
    assert.equal(degraded.disks.length, 1);
    assert.equal(degraded.diskAlerts, 1);
    assert.equal(degraded.arrayHealth, "degraded");
  });

  it("formats byte sizes cleanly", () => {
    assert.equal(formatBytes(512 * 1024 ** 2), "512 MB");
    assert.equal(formatBytes(16 * 1024 ** 3), "16 GB");
    assert.equal(formatBytes(18.4 * 1024 ** 4), "18.4 TB");
    assert.equal(formatBytesPair(16 * 1024 ** 3, 64 * 1024 ** 3), "16 / 64 GB");
    assert.equal(formatBytesPair(18.4 * 1024 ** 4, 32 * 1024 ** 4), "18.4 / 32 TB");
  });
});
