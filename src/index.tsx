#!/usr/bin/env node
import React from 'react';
import { render } from 'ink';
import { App } from './components/App.js';

if (!process.stdin.isTTY) {
  console.log('⚠️  This CLI requires a proper terminal environment.');
  console.log('Please run it directly in your terminal, not through an IDE or script.');
  process.exit(1);
}

try {
  render(<App />);
} catch (error) {
  if (error instanceof Error && error.message.includes('Raw mode')) {
    console.log('⚠️  Raw mode not supported in this environment.');
    console.log('This CLI works best in a proper terminal.');
    console.log('Try running it directly in your terminal instead of through an IDE.');
    process.exit(1);
  }
  throw error;
}