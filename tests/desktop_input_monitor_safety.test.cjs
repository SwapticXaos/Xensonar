'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cpp = fs.readFileSync('native/desktop/Source/AudioEngine.cpp', 'utf8');
const header = fs.readFileSync('native/desktop/Source/AudioEngine.h', 'utf8');

test('monitoring is gated before backend changes and before device shutdown can fail', () => {
  const switching = cpp.split('juce::var AudioEngine::setAudioBackend')[1].split('void AudioEngine::silenceInputMonitor')[0];
  const silence = cpp.split('void AudioEngine::silenceInputMonitor')[1].split('juce::var AudioEngine::setInputMonitor')[0];
  const toggle = cpp.split('juce::var AudioEngine::setInputMonitor')[1].split('double AudioEngine::getOutputLatencySeconds')[0];
  assert.match(header, /bool inputMonitorEnabled = false/);
  assert.ok(switching.indexOf('silenceInputMonitor();') >= 0);
  assert.ok(switching.indexOf('silenceInputMonitor();') < switching.indexOf('deviceManager.setCurrentAudioDeviceType'));
  assert.ok(silence.indexOf('enabled.store (false') < silence.indexOf('rebuildConnections()'));
  assert.ok(toggle.indexOf('silenceInputMonitor();') < toggle.indexOf('deviceManager.setAudioDeviceSetup'));
  assert.match(switching, /inputMonitorDisabledOnSwitch/);
});
