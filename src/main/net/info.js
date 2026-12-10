// info.js — état réseau complet via PowerShell (objets, donc non localisés).
'use strict';
const { runPS, IS_WIN } = require('../sys');
const { ping } = require('./ping');

const PS_STATUS = `
$out = @{}
$out.adapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | ForEach-Object {
  $dd = $null
  if ($_.DriverDate) { try { $dd = $_.DriverDate.ToString('yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture) } catch {} }
  [pscustomobject]@{
    name = $_.Name; ifIndex = $_.ifIndex; desc = $_.InterfaceDescription; status = [string]$_.Status;
    speed = [string]$_.LinkSpeed; mac = $_.MacAddress; media = [string]$_.MediaType;
    physMedia = [string]$_.PhysicalMediaType; driverVersion = [string]$_.DriverVersion; driverDate = $dd
  }
})
$out.profiles = @(Get-NetConnectionProfile -ErrorAction SilentlyContinue | ForEach-Object {
  [pscustomobject]@{ alias = $_.InterfaceAlias; name = $_.Name; category = [string]$_.NetworkCategory;
    v4 = [string]$_.IPv4Connectivity; v6 = [string]$_.IPv6Connectivity }
})
$out.ip = @(Get-NetIPConfiguration -ErrorAction SilentlyContinue | ForEach-Object {
  $v4 = $_.IPv4Address | Select-Object -First 1
  $gw = ($_.IPv4DefaultGateway | Select-Object -First 1).NextHop
  $dns = @($_.DNSServer | Where-Object { $_.AddressFamily -eq 2 } | ForEach-Object { $_.ServerAddresses }) | Select-Object -Unique
  [pscustomobject]@{ alias = $_.InterfaceAlias; ip = $v4.IPAddress; prefix = $v4.PrefixLength; gw = $gw;
    dns = @($dns); dhcp = ($v4.PrefixOrigin -eq 'Dhcp') }
})
$out.stats = @(Get-NetAdapterStatistics -ErrorAction SilentlyContinue | ForEach-Object {
  [pscustomobject]@{ name = $_.Name; rx = [int64]$_.ReceivedBytes; tx = [int64]$_.SentBytes }
})
$cls = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}'
$out.power = @(Get-ChildItem $cls -ErrorAction SilentlyContinue | ForEach-Object {
  $d = $_.GetValue('DriverDesc')
  if ($d) { [pscustomobject]@{ desc = $d; pnp = $_.GetValue('PnPCapabilities') } }
})
$out.dns = @(Get-DnsClientServerAddress -ErrorAction SilentlyContinue | Where-Object { $_.AddressFamily -eq 2 } | ForEach-Object {
  [pscustomobject]@{ alias = $_.InterfaceAlias; servers = @($_.ServerAddresses) }
})
ConvertTo-Json -Compress -Depth 6
`;

function asArray(x) {
  if (x == null) return [];
  return Array.isArray(x) ? x : [x];
}

let cache = { at: 0, data: null };

async function fetchRaw({ fresh = false } = {}) {
  if (!IS_WIN) return null;
  const now = Date.now();
  if (!fresh && cache.data && now - cache.at < 1500) return cache.data;
  const r = await runPS(PS_STATUS, { timeout: 20000 });
  try {
    const data = JSON.parse(r.stdout.trim());
    cache = { at: now, data };
    return data;
  } catch {
    return cache.data;
  }
}

/** Adapter IP config principal (celui qui a une passerelle). */
function primaryIp(raw) {
  const ips = asArray(raw.ip);
  return ips.find((i) => i.gw) || ips.find((i) => i.ip) || ips.find((i) => i.alias) || null;
}

function adapterByName(raw, name) {
  return asArray(raw.adapters).find((a) => a.name === name) || null;
}

function profileFor(raw, alias) {
  return asArray(raw.profiles).find((p) => p.alias === alias) || null;
}

/** Power-saving Wi-Fi détecté (PnPCapabilities != 24 sur une carte sans-fil). */
function isWifiAdapter(a) {
  if (!a) return false;
  const s = `${a.desc || ''} ${a.media || ''} ${a.physMedia || ''}`.toLowerCase();
  return /wi-?fi|wlan|802\.11|wireless|sans.fil/.test(s);
}

function powerSaveState(raw) {
  const wifiAdapters = asArray(raw.adapters).filter(isWifiAdapter);
  const power = asArray(raw.power);
  const states = wifiAdapters.map((a) => {
    const p = power.find((x) => x.desc && a.desc && x.desc.trim() === a.desc.trim());
    const pnp = p ? p.pnp : null;
    return { name: a.name, desc: a.desc, pnp, saving: !(Number(pnp) === 24) };
  });
  return { wifi: states, anySaving: states.some((s) => s.saving) };
}

async function getStatus({ withPing = true } = {}) {
  const raw = await fetchRaw({ fresh: true });
  if (!raw) {
    return { supported: false, online: false, platform: process.platform };
  }

  const adapters = asArray(raw.adapters);
  const ip = primaryIp(raw);
  const alias = ip ? ip.alias : (adapters[0] && adapters[0].name) || null;
  const adapter = alias ? adapterByName(raw, alias) : null;
  const profile = alias ? profileFor(raw, alias) : null;
  const stats = asArray(raw.stats);
  const power = powerSaveState(raw);

  const online = asArray(raw.profiles).some((p) => p.v4 === 'Internet') || !!(ip && ip.gw);

  let latency = null;
  if (withPing && ip && ip.gw) {
    const p = await ping(ip.gw, { count: 2, timeout: 800 });
    latency = { target: ip.gw, avg: p.avg, loss: p.lossPct };
  }

  return {
    supported: true,
    platform: process.platform,
    online,
    adapter: adapter
      ? {
          name: adapter.name,
          desc: adapter.desc,
          status: adapter.status,
          speed: adapter.speed,
          mac: adapter.mac,
          media: adapter.media,
          driverVersion: adapter.driverVersion,
          driverDate: adapter.driverDate,
          wifi: isWifiAdapter(adapter),
        }
      : null,
    ip: ip ? { alias: ip.alias, address: ip.ip, prefix: ip.prefix, gateway: ip.gw, dhcp: ip.dhcp, dns: asArray(ip.dns) } : null,
    profile: profile ? { name: profile.name, category: profile.category, connectivity: profile.v4 } : null,
    stats: stats.map((s) => ({ name: s.name, rx: Number(s.rx), tx: Number(s.tx) })),
    powerSave: power,
    latency,
    serverTime: Date.now(),
  };
}

module.exports = { getStatus, fetchRaw, primaryIp, adapterByName, profileFor, isWifiAdapter, asArray };
