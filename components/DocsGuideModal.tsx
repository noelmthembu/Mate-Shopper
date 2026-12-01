import React, { useState, useEffect } from 'react';
import { 
  X, BookOpen, Layers, Cpu, Code2, Clipboard, Check, Terminal, PlayCircle, 
  DownloadCloud, Database, GitBranch, ShieldCheck, Heart, AlertCircle, 
  Sparkles, Server, FileJson, CheckCircle2, ChevronRight, Activity, Calendar
} from 'lucide-react';
import { getCachedStores, loadStoreCache } from '../services/storageService';
import { StoreCache } from '../types';

interface DocsGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocsGuideModal: React.FC<DocsGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeMainTab, setActiveMainTab] = useState<'spec' | 'scraper' | 'exporter'>('spec');
  const [activeSpecSubTab, setActiveSpecSubTab] = useState<'overview' | 'sdlc' | 'schemas'>('overview');
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  
  // Exporter state
  const [cachedStores, setCachedStores] = useState<{name: string, location: string, lastSynced: string}[]>([]);
  const [selectedStoreToExport, setSelectedStoreToExport] = useState<string>('');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const stores = getCachedStores();
      setCachedStores(stores);
      if (stores.length > 0) {
        setSelectedStoreToExport(`${stores[0].name} | ${stores[0].location}`);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handleExportFile = () => {
    if (!selectedStoreToExport) {
      setExportMessage("Please download at least one offline store catalog first.");
      return;
    }

    const [name, location] = selectedStoreToExport.split(' | ').map(s => s.trim());
    const storeData = loadStoreCache(name, location);

    if (!storeData) {
      setExportMessage("Could not retrieve offline data for the chosen store.");
      return;
    }

    const jsonString = JSON.stringify(storeData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name.toLowerCase().replace(/\s+/g, '_')}_offline_catalog.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportMessage(`Successfully exported data for "${name}" !`);
    setTimeout(() => setExportMessage(null), 4000);
  };

  const pythonScraperCode = `import google.generativeai as genai
import requests
from bs4 import BeautifulSoup
import json

# Configure Gemini API client
genai.configure(api_key="YOUR_FREE_API_KEY")
model = genai.GenerativeModel('gemini-1.5-flash')

def scrape_with_gemini(url):
    print(f"Connecting to {url}...")
    # 1. Fetch the webpage content securely
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
    }
    response = requests.get(url, headers=headers)
    soup = BeautifulSoup(response.text, 'html.parser')
    
    # Clean up the markup to preserve context tokens
    for script_or_style in soup(["script", "style", "meta", "noscript"]):
        script_or_style.decompose()
    
    # Extract clean layout text text
    clean_text = soup.get_text(separator='\\n', strip=True)

    # 2. Instruct Gemini 1.5 Flash to parse and return structured JSON
    prompt = f"""
    Analyze the text content from cataloguespecials.co.za and extract active specials.
    Extract the product name, brand, original price, discounted price, image/logo URL.
    
    Format the response as a strict, valid JSON matching this schema:
    {{
      "products": [
        {{
          "id": "unique-alphanumeric-string",
          "name": "Product Name",
          "brand": "Manufacturer or Brand",
          "price": 129.99,
          "specialPrice": 99.99,
          "discountLabel": "E.g. Save R30 or Buy 2 for R180",
          "requiresLoyaltyCard": false,
          "unit": "e.g. 2L, 500g, Pack of 6",
          "category": ["Food", "Fresh & Perishables"],
          "logoUrl": "https://brand-logo-url-here.png"
        }}
      ]
    }}
    
    TEXT FROM CATALOGUE:
    {clean_text[:28000]}
    """
    
    print("Asking Gemini 1.5 Flash to parse and structure data...")
    result = model.generate_content(prompt)
    
    # Strip markdown code blocks if the model puts them in
    text_content = result.text.strip()
    if text_content.startswith("\`\`\`"):
        text_content = text_content.replace("\`\`\`json", "").replace("\`\`\`", "").strip()
        
    return text_content

# Fetch and store results offline
try:
    data_json = scrape_with_gemini("https://www.cataloguespecials.co.za/stores/pick-n-pay")
    with open("pick_n_pay_offline_catalog.json", "w") as f:
        f.write(data_json)
    print("Catalog successfully stored offline as pick_n_pay_offline_catalog.json!")
except Exception as e:
    print(f"Extraction Pipeline Error: {e}")`;

  const yamlGithubCode = `name: Daily Catalog Sync
on:
  schedule:
    - cron: '0 4 * * *' # Runs automatically every morning at 4:00 AM UTC
  workflow_dispatch: # Allows manual pipeline triggering

jobs:
  scrape-and-commit:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Codebase
        uses: actions/checkout@v3

      - name: Setup Python Runtime
        uses: actions/setup-python@v4
        with:
          python-version: '3.10'

      - name: Install Scraping Stack
        run: |
          pip install google-generativeai requests beautifulsoup4

      - name: Execute Gemini Web Scraper
        env:
          GEMINI_API_KEY: \${{ secrets.GEMINI_API_KEY }}
        run: |
          python scraper.py

      - name: Commit & Push Synthesized Metadata
        run: |
          git config --global user.name 'ShopMate Bot'
          git config --global user.email 'bot@shopmate.ai'
          git add pick_n_pay_offline_catalog.json
          git commit -m "Automated Catalog Update (Gemini Scraper)" || exit 0
          git push`;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      {/* Container */}
      <div className="bg-white w-full max-w-5xl h-[88vh] md:h-[80vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-slate-100">
        
        {/* Modal Header */}
        <header className="bg-slate-950 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-tr from-indigo-500 to-indigo-600 rounded-xl">
              <BookOpen size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">Technical Specification & AI Scraper Hub</h2>
              <p className="text-[10px] text-indigo-300 font-extrabold tracking-widest uppercase">System Documentation Centre</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </header>

        {/* Global Nav Tabs */}
        <div className="bg-slate-900 border-b border-slate-800 px-6 py-2.5 flex items-center gap-2">
          <button
            onClick={() => setActiveMainTab('spec')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
              activeMainTab === 'spec' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Layers size={14} />
            System Specification
          </button>
          <button
            onClick={() => setActiveMainTab('scraper')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
              activeMainTab === 'scraper' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Cpu size={14} />
            AI Scraper Guide
          </button>
          <button
            onClick={() => setActiveMainTab('exporter')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
              activeMainTab === 'exporter' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <DownloadCloud size={14} />
            Data Export Centre
          </button>
        </div>

        {/* Workspace Panels */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row bg-slate-50">
          
          {/* Sub-navigation for Specifications Tab */}
          {activeMainTab === 'spec' && (
            <div className="w-full md:w-56 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-4 shrink-0 flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-x-visible">
              <button
                onClick={() => setActiveSpecSubTab('overview')}
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-extrabold tracking-wide transition-all whitespace-nowrap text-left w-full cursor-pointer ${
                  activeSpecSubTab === 'overview' 
                    ? 'bg-slate-100 text-slate-900 border-l-4 border-indigo-600 pl-2.5 font-black' 
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Activity size={14} />
                Overview & Architecture
              </button>
              <button
                onClick={() => setActiveSpecSubTab('sdlc')}
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-extrabold tracking-wide transition-all whitespace-nowrap text-left w-full cursor-pointer ${
                  activeSpecSubTab === 'sdlc' 
                    ? 'bg-slate-100 text-slate-900 border-l-4 border-indigo-600 pl-2.5 font-black' 
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Calendar size={14} />
                Agile SDLC Phases
              </button>
              <button
                onClick={() => setActiveSpecSubTab('schemas')}
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-extrabold tracking-wide transition-all whitespace-nowrap text-left w-full cursor-pointer ${
                  activeSpecSubTab === 'schemas' 
                    ? 'bg-slate-100 text-slate-900 border-l-4 border-indigo-600 pl-2.5 font-black' 
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Database size={14} />
                Database Schema & API
              </button>
            </div>
          )}

          {/* Core Scrollable Reading Panel */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">

            {/* TAB: SYSTEM SPEC - OVERVIEW */}
            {activeMainTab === 'spec' && activeSpecSubTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-black text-slate-900">1. Executive Overview & Architecture</h3>
                  <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                    ShopMate is designed as an <strong>Offline-First smart shopping portal</strong> inspired by local store discount structures of catalog platforms. 
                    It operates by pre-fetching extensive product databases, saving full store lists, and serving smart budget calculations without active data usage.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest block mb-1">Architecture</span>
                    <h4 className="font-extrabold text-slate-950 text-sm flex items-center gap-2">
                      <Server size={14} /> Dynamic Fallback Engine
                    </h4>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Maintains dual routing of user queries. Uses Google Gemini 1.5 Flash in connected mode to generate context-rich list changes, and matches local fuzzy indexes in offline mode.
                    </p>
                  </div>
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest block mb-1">Data Layer</span>
                    <h4 className="font-extrabold text-slate-950 text-sm flex items-center gap-2">
                      <Database size={14} /> IndexedDB & Storage
                    </h4>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Utilizes Dexie.js style schema abstractions backed by robust asynchronous storage structures to store product listings, prices, brand assets, and historic runs safely.
                    </p>
                  </div>
                </div>

                {/* High Level Requirements Checklists */}
                <div className="p-5 bg-indigo-50/60 border border-indigo-100 rounded-2xl">
                  <h4 className="font-black text-indigo-950 text-sm mb-3 flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-indigo-600" />
                    High-Level Requirements Status Matrix
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="flex items-start gap-2.5 text-xs">
                      <CheckCircle2 size={16} className="text-green-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900 block">Offline Mode Catalog Store</span>
                        <span className="text-slate-500 text-[11px]">Download, update, and search items fully without network.</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 text-xs">
                      <CheckCircle2 size={16} className="text-green-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900 block">Live Geolocation Discovery</span>
                        <span className="text-slate-500 text-[11px]">Autodetects nearby coordinates using Google Maps grounding.</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 text-xs">
                      <CheckCircle2 size={16} className="text-green-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900 block">Cheaper Alternatives & Budgeting</span>
                        <span className="text-slate-500 text-[11px]">Real time alerts and budget trackers to analyze limits.</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 text-xs">
                      <CheckCircle2 size={16} className="text-green-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900 block">Data Export Pipeline (Section 6.3)</span>
                        <span className="text-slate-500 text-[11px]">Export cached store lists into a text/JSON file directly.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Framework Stack */}
                <div>
                  <h4 className="font-black text-slate-900 text-sm mb-3 flex items-center gap-1.5">
                    <Cpu size={16} className="text-slate-600" />
                    Technological Stack Configuration (Section 4)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                      <span className="font-bold text-slate-900 text-xs block">React & Vite</span>
                      <span className="text-[10px] text-slate-400 font-medium">Fast UI Component Layer</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                      <span className="font-bold text-slate-900 text-xs block">TypeScript</span>
                      <span className="text-[10px] text-slate-400 font-medium">Full Type Safety</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                      <span className="font-bold text-slate-900 text-xs block">Tailwind CSS</span>
                      <span className="text-[10px] text-slate-400 font-medium">Atomic UI Utilities</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                      <span className="font-bold text-slate-900 text-xs block">Dexie / Cache</span>
                      <span className="text-[10px] text-slate-400 font-medium">Persistent Off-grid Indexed</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: SYSTEM SPEC - SDLC */}
            {activeMainTab === 'spec' && activeSpecSubTab === 'sdlc' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-black text-slate-900">2. Software Development Life Cycle (SDLC)</h3>
                  <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                    Following an <strong>Agile (Scrum)</strong> development model ensures iterative releases, constant optimization of search indexes, and rigorous testing of offline synchronization.
                  </p>
                </div>

                {/* Vertical Timeline */}
                <div className="space-y-4 relative before:absolute before:left-3 md:before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200">
                  
                  <div className="relative pl-10 md:pl-12">
                    <div className="absolute left-1 md:left-2 top-1.5 w-4 h-4 rounded-full bg-indigo-600 border-4 border-indigo-50 flex items-center justify-center" />
                    <div>
                      <span className="text-[9px] font-black text-indigo-600 uppercase tracking-wider block bg-indigo-50 w-max px-2 py-0.5 rounded-full mb-1">Phase 2.1</span>
                      <h4 className="font-extrabold text-slate-900 text-sm">Planning & Risk Management</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Identify key stakeholders, timelines, budget tolerances, and primary local retailer structures. Assessed mitigation plans for browser local quotas and sandboxed execution boundaries.
                      </p>
                    </div>
                  </div>

                  <div className="relative pl-10 md:pl-12">
                    <div className="absolute left-1 md:left-2 top-1.5 w-4 h-4 rounded-full bg-slate-400 border-4 border-slate-50 flex items-center justify-center" />
                    <div>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block bg-slate-100 w-max px-2 py-0.5 rounded-full mb-1">Phase 2.2 & 2.3</span>
                      <h4 className="font-extrabold text-slate-900 text-sm">Requirements & System Architecture</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Define robust data flow paradigms to match stores, catalogues, specials, and user items. Model offline transition vectors using service workers and pre-synchronized databases.
                      </p>
                    </div>
                  </div>

                  <div className="relative pl-10 md:pl-12">
                    <div className="absolute left-1 md:left-2 top-1.5 w-4 h-4 rounded-full bg-slate-400 border-4 border-slate-50 flex items-center justify-center" />
                    <div>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block bg-slate-100 w-max px-2 py-0.5 rounded-full mb-1">Phase 2.4 & 2.5</span>
                      <h4 className="font-extrabold text-slate-900 text-sm">Development & Rigorous Pipeline Testing</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Implement fluid UI systems, design clean schemas into storage APIs, and run edge unit-testing loops. Emulate spotty networks using offline conditions down to absolute zeros to test data integrity.
                      </p>
                    </div>
                  </div>

                  <div className="relative pl-10 md:pl-12">
                    <div className="absolute left-1 md:left-2 top-1.5 w-4 h-4 rounded-full bg-slate-400 border-4 border-slate-50 flex items-center justify-center" />
                    <div>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block bg-slate-100 w-max px-2 py-0.5 rounded-full mb-1">Phase 2.6</span>
                      <h4 className="font-extrabold text-slate-900 text-sm">Continuous Integration & Deployment</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Deploy production builds to scalable Docker containers on Cloud Run. Sync catalogs with robust background workers to guarantee fresh retailer specs and brand logos in daily loops.
                      </p>
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* TAB: SYSTEM SPEC - SCHEMAS */}
            {activeMainTab === 'spec' && activeSpecSubTab === 'schemas' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-black text-slate-900">3. Conceptual Data Architectures & APIs</h3>
                  <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                    Designed for extremely fast transactions, the local data layer maps nested structures into highly searchable schemas.
                  </p>
                </div>

                {/* Store Schema Block */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-indigo-500" />
                      Store Cache Type Structure (TypeScript representation)
                    </span>
                    <button 
                      onClick={() => handleCopy('interface StoreCache {\n  storeName: string;\n  location: string;\n  lastSynced: string;\n  products: ProductCatalogItem[];\n}', 'storeSchema')}
                      className="text-[10px] bg-slate-100 flex items-center gap-1 hover:bg-slate-200 text-slate-600 px-2 py-1 rounded-lg border border-slate-200 font-bold tracking-wide transition-all"
                    >
                      {copiedSection === 'storeSchema' ? <Check size={10} className="text-green-600" /> : <Clipboard size={10} />}
                      {copiedSection === 'storeSchema' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-slate-900 text-slate-300 p-4 rounded-2xl text-xs font-mono overflow-x-auto leading-relaxed border border-slate-800">
{`interface StoreCache {
  storeName: string;
  location: string;
  lastSynced: string;
  products: ProductCatalogItem[];
}`}
                  </pre>
                </div>

                {/* Product Schema Block */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-indigo-500" />
                      Product Catalog Item Structure
                    </span>
                    <button 
                      onClick={() => handleCopy('interface ProductCatalogItem {\n  id: string;\n  name: string;\n  brand: string;\n  price: number;\n  unit: string;\n  unitPrice: number;\n  category: string[];\n  logoUrl?: string;\n  logoBase64?: string;\n  specialPrice?: number;\n  discountLabel?: string;\n  requiresLoyaltyCard?: boolean;\n}', 'prodSchema')}
                      className="text-[10px] bg-slate-100 flex items-center gap-1 hover:bg-slate-200 text-slate-600 px-2 py-1 rounded-lg border border-slate-200 font-bold tracking-wide transition-all"
                    >
                      {copiedSection === 'prodSchema' ? <Check size={10} className="text-green-600" /> : <Clipboard size={10} />}
                      {copiedSection === 'prodSchema' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-slate-900 text-slate-300 p-4 rounded-2xl text-xs font-mono overflow-x-auto leading-relaxed border border-slate-800">
{`interface ProductCatalogItem {
  id: string;
  name: string;
  brand: string;
  price: number;
  unit: string;
  unitPrice: number;
  category: string[];
  logoUrl?: string; // Original URL
  logoBase64?: string; // Compressed Base64 for offline storage
  specialPrice?: number;
  discountLabel?: string;
  requiresLoyaltyCard?: boolean;
}`}
                  </pre>
                </div>

                {/* API Design and Endpoints */}
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm mb-2.5">API Design Endpoints Configuration (Section 7)</h4>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="bg-green-100 text-green-800 text-[10px] font-black tracking-wider uppercase px-2 py-1 rounded-md">GET</span>
                      <span className="font-mono text-xs text-slate-800">/api/stores</span>
                      <span className="text-xs text-slate-400 font-medium ml-auto">Search and filter active store locations</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="bg-green-100 text-green-800 text-[10px] font-black tracking-wider uppercase px-2 py-1 rounded-md">GET</span>
                      <span className="font-mono text-xs text-slate-800">/api/stores/{"{id}"}/products</span>
                      <span className="text-xs text-slate-400 font-medium ml-auto">Load catalog products & specials</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="bg-indigo-100 text-indigo-800 text-[10px] font-black tracking-wider uppercase px-2 py-1 rounded-md">POST</span>
                      <span className="font-mono text-xs text-slate-800">/api/shopping-lists</span>
                      <span className="text-xs text-slate-400 font-medium ml-auto">Sync lists back and forth on reconnect</span>
                    </div>
                  </div>
                </div>

              </div>
            )}


            {/* TAB: AI SCRAPER GUIDE */}
            {activeMainTab === 'scraper' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-black text-slate-900">Guide: Free AI-Powered Web Scraper with Gemini</h3>
                  <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                    You can gather active specials and retail catalogues without paid servers or infrastructure by letting <strong>Google Gemini 1.5 Flash</strong> clean up raw elements and structure them dynamically into offline-friendly outputs.
                  </p>
                </div>

                <div className="bg-slate-950 p-5 rounded-2xl text-white">
                  <h4 className="text-base font-extrabold text-indigo-400 mb-2 flex items-center gap-2">
                    <Sparkles size={16} /> Gemini AI Scraper Architecture
                  </h4>
                  <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed font-semibold">
                    <li className="flex items-start gap-2">
                      <ChevronRight size={14} className="text-indigo-400 shrink-0 mt-0.5" />
                      <span><strong>Get a FREE API Key:</strong> Retrieve a standard Gemini developer key from Google AI Studio. It supports 15 RPM for free, which fits catalog updates perfectly.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <ChevronRight size={14} className="text-indigo-400 shrink-0 mt-0.5" />
                      <span><strong>Scraping Raw text:</strong> Fetch HTML lists with BeautifulSoup (Python) or Cheerio (JS), decompose useless scripts/stylesheets, and feed the clean output to the model.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <ChevronRight size={14} className="text-indigo-400 shrink-0 mt-0.5" />
                      <span><strong>AI Structuring:</strong> Rather than writing complex code parsing fragile DOM selectors, prompt the model to return strict JSON using its deep semantic catalog parsing.</span>
                    </li>
                  </ul>
                </div>

                {/* Python Scraper Codeblock */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Terminal size={14} className="text-slate-500" />
                      Python Scraping Pipeline Script (`scraper.py`)
                    </span>
                    <button 
                      onClick={() => handleCopy(pythonScraperCode, 'pyScraper')}
                      className="text-[10px] bg-slate-100 flex items-center gap-1 hover:bg-slate-200 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200 font-bold tracking-wide transition-all"
                    >
                      {copiedSection === 'pyScraper' ? <Check size={10} className="text-green-600" /> : <Clipboard size={10} />}
                      {copiedSection === 'pyScraper' ? 'Copied Code' : 'Copy Code'}
                    </button>
                  </div>
                  <pre className="bg-slate-900 text-slate-300 p-4 h-80 rounded-2xl text-xs font-mono overflow-auto leading-relaxed border border-slate-800 custom-scrollbar">
                    {pythonScraperCode}
                  </pre>
                </div>

                {/* Github Actions Workflows */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <GitBranch size={14} className="text-slate-500" />
                      Automatic Scheduling Workflow (`.github/workflows/sync.yml`)
                    </span>
                    <button 
                      onClick={() => handleCopy(yamlGithubCode, 'yamlSync')}
                      className="text-[10px] bg-slate-100 flex items-center gap-1 hover:bg-slate-200 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200 font-bold tracking-wide transition-all"
                    >
                      {copiedSection === 'yamlSync' ? <Check size={10} className="text-green-600" /> : <Clipboard size={10} />}
                      {copiedSection === 'yamlSync' ? 'Copied Workflow' : 'Copy Workflow'}
                    </button>
                  </div>
                  <pre className="bg-slate-900 text-slate-300 p-4 h-80 rounded-2xl text-xs font-mono overflow-auto leading-relaxed border border-slate-800 custom-scrollbar">
                    {yamlGithubCode}
                  </pre>
                </div>

                {/* Best Practices banner */}
                <div className="p-4 bg-amber-50 border border-amber-100 text-amber-900 text-xs rounded-xl flex gap-3 leading-relaxed">
                  <AlertCircle size={20} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block mb-0.5">Scraper Best Practices Alert</span>
                    Always review a website's <strong>robots.txt</strong> guidelines before crawling. Pre-filter and strip unnecessary nodes before invoking Gemini models to stay well within free tier tokens constraints and optimize the payload speeds.
                  </div>
                </div>

              </div>
            )}


            {/* TAB: DATA EXPORTER CENTRE */}
            {activeMainTab === 'exporter' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-black text-slate-900">4. Interactive Store Exporter Centre</h3>
                  <p className="text-slate-500 text-sm mt-1 leading-relaxed">
                    Fulfilling <strong>Requirements 3.1 & 6.3</strong> of the system specification, this interface communicates directly with local caching directories, compiling full offline catalog data arrays for instant system export.
                  </p>
                </div>

                {exportMessage && (
                  <div className={`p-4 rounded-xl border flex items-center gap-2 text-xs font-black leading-none ${
                    exportMessage.includes('Successfully')
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                      : 'bg-rose-50 text-rose-800 border-rose-100'
                  }`}>
                    {exportMessage.includes('Successfully') ? <Check size={16} className="text-emerald-500" /> : <AlertCircle size={16} className="text-rose-500" />}
                    <span>{exportMessage}</span>
                  </div>
                )}

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Select Cache store to export</label>
                    <select 
                      value={selectedStoreToExport}
                      onChange={(e) => setSelectedStoreToExport(e.target.value)}
                      disabled={cachedStores.length === 0}
                      className="w-full text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl p-3 focus:ring-4 focus:ring-indigo-500/20 text-slate-800 cursor-pointer"
                    >
                      {cachedStores.length === 0 ? (
                        <option value="">No offline stores cached. Please download a store catalog first.</option>
                      ) : (
                        cachedStores.map((s, idx) => {
                          const val = `${s.name} | ${s.location}`;
                          return <option key={idx} value={val}>{s.name} ({s.location})</option>;
                        })
                      )}
                    </select>
                  </div>

                  <div className="pt-3 flex flex-col sm:flex-row items-center gap-3.5">
                    <button
                      onClick={handleExportFile}
                      disabled={cachedStores.length === 0}
                      className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider px-6 py-3 rounded-xl transition-all shadow-md shadow-indigo-100 flex items-center justify-center gap-2 cursor-pointer hover:scale-105 active:scale-95 duration-200"
                    >
                      <FileJson size={16} />
                      Export Store to JSON File
                    </button>
                    {cachedStores.length > 0 && (
                      <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">
                        Conforms to Section 6.3 (Offline spec export)
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-slate-100 rounded-2xl border border-slate-200 text-slate-600 text-xs leading-relaxed space-y-2">
                  <span className="font-extrabold text-slate-900 flex items-center gap-1">
                    <FileJson size={14} className="text-slate-500" />
                    How to Import or Use the Exported Data
                  </span>
                  <p className="font-medium text-slate-500">
                    The exported catalog is compiled into a highly structured JSON file containing catalog items, standard prices, active specials, promotional deals and base64 encoded local image assets. This export is fully human-readable and can be shared, backed up, or plugged directly into external scraping pipelines.
                  </p>
                </div>
              </div>
            )}

          </div>

        </div>

        {/* Modal Footer */}
        <footer className="bg-slate-100 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between text-xs font-extrabold text-slate-400 uppercase tracking-widest bg-white">
          <span>ShopMate Platform Documation</span>
          <span className="flex items-center gap-1">Designed with <Heart size={10} className="text-rose-500 fill-rose-500" /> for SA Retailers</span>
        </footer>

      </div>
    </div>
  );
};
