#!/usr/bin/env node

/**
 * SecureChat Deployment Verification Script
 * Checks if all required files are present for deployment
 */

const fs = require('fs');
const path = require('path');

const requiredFiles = [
    'index.html',
    'app.js',
    'package.json',
    'README.md',
    'netlify.toml',
    'vercel.json'
];

const optionalFiles = [
    '.gitignore',
    'package-lock.json'
];

console.log('🚀 SecureChat Deployment Check\n');

let allGood = true;

// Check required files
console.log('📋 Checking required files:');
requiredFiles.forEach(file => {
    if (fs.existsSync(file)) {
        console.log(`✅ ${file}`);
    } else {
        console.log(`❌ ${file} - MISSING!`);
        allGood = false;
    }
});

// Check optional files
console.log('\n📋 Checking optional files:');
optionalFiles.forEach(file => {
    if (fs.existsSync(file)) {
        console.log(`✅ ${file}`);
    } else {
        console.log(`⚠️  ${file} - Optional but recommended`);
    }
});

// Check file sizes
console.log('\n📊 File sizes:');
requiredFiles.forEach(file => {
    if (fs.existsSync(file)) {
        const stats = fs.statSync(file);
        const sizeKB = (stats.size / 1024).toFixed(2);
        console.log(`   ${file}: ${sizeKB} KB`);
    }
});

// Check package.json scripts
console.log('\n🔧 Checking deployment scripts:');
try {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const scripts = packageJson.scripts || {};
    
    const deployScripts = [
        'dev',
        'start', 
        'build',
        'deploy:netlify',
        'deploy:vercel'
    ];
    
    deployScripts.forEach(script => {
        if (scripts[script]) {
            console.log(`✅ ${script}: ${scripts[script]}`);
        } else {
            console.log(`❌ ${script} - Missing script`);
        }
    });
} catch (error) {
    console.log('❌ Error reading package.json');
    allGood = false;
}

// Final result
console.log('\n' + '='.repeat(50));
if (allGood) {
    console.log('🎉 All checks passed! Ready for deployment.');
    console.log('\n🚀 Quick deployment options:');
    console.log('   • Drag folder to netlify.com');
    console.log('   • Run: npm run deploy:netlify');
    console.log('   • Run: npm run deploy:vercel');
    console.log('   • Push to GitHub → Enable Pages');
} else {
    console.log('⚠️  Some issues found. Please fix before deploying.');
    process.exit(1);
}