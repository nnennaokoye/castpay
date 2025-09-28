'use client'

import React, { useState } from 'react';
import { castPayAPI } from '../lib/api';

export default function ApiTest() {
  const [testResults, setTestResults] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);

  const addResult = (message: string) => {
    setTestResults(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
  };

  const testBackendConnection = async () => {
    setTesting(true);
    setTestResults([]);
    
    try {
      addResult('🔄 Testing backend connection...');
      
      // Test 1: Health check
      try {
        const health = await castPayAPI.getHealth();
        addResult(`✅ Health check successful: ${JSON.stringify(health)}`);
      } catch (error) {
        addResult(`❌ Health check failed: ${error instanceof Error ? error.message : String(error)}`);
      }

      // Test 2: Username resolution
      try {
        const resolution = await castPayAPI.resolveUsername('vitalik.eth');
        addResult(`✅ Username resolution successful: ${JSON.stringify(resolution)}`);
      } catch (error) {
        addResult(`❌ Username resolution failed: ${error instanceof Error ? error.message : String(error)}`);
      }

      // Test 3: Direct fetch to check if backend is accessible
      try {
        const response = await fetch('https://00692bb93831.ngrok-free.app/health', {
          method: 'GET',
          mode: 'cors'
        });
        const text = await response.text();
        addResult(`🔍 Direct fetch response: ${response.status} - ${text.substring(0, 200)}`);
      } catch (error) {
        addResult(`❌ Direct fetch failed: ${error instanceof Error ? error.message : String(error)}`);
      }

      // Test 4: Test CORS preflight
      try {
        const response = await fetch('https://00692bb93831.ngrok-free.app/api/users/resolve/vitalik.eth', {
          method: 'OPTIONS'
        });
        addResult(`🔍 OPTIONS request: ${response.status} ${response.statusText}`);
      } catch (error) {
        addResult(`❌ OPTIONS request failed: ${error instanceof Error ? error.message : String(error)}`);
      }

    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="glass-card p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">API Connection Test</h3>
        <button 
          onClick={testBackendConnection}
          disabled={testing}
          className="btn-secondary px-3 py-1 text-xs"
        >
          {testing ? 'Testing...' : 'Test API'}
        </button>
      </div>
      
      {testResults.length > 0 && (
        <div className="bg-slate-800 p-3 rounded-lg max-h-60 overflow-y-auto">
          {testResults.map((result, index) => (
            <div key={index} className="text-xs text-slate-300 mb-1 font-mono">
              {result}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
