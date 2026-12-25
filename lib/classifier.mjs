/**
 * Multi-dimensional classification & daily diff engine for GitHub-open.
 * Classifies any GitHub repository by:
 * - Subject (科目 / 領域)
 * - Use Case (用途 / 場景)
 * - Company / Organization (公司 / 組織) & Company Category
 * - Language, License, Tags, Activity & Daily Change Diff (added / updated / modified / archived / deleted / unchanged)
 */

export const SUBJECTS = [
  'AI / LLM / ML',
  '軟件開發 / 全端',
  '雲端 / DevOps / 基礎設施',
  '網絡安全 / 系統底層',
  '科學研究 / 數據分析',
  '設計 / 生產力 / 商業應用',
  '遊戲 / 圖形與多媒體',
  '區塊鏈 / Web3',
  '教育 / 精選資源',
];

export const CHANGE_TYPES = {
  added: '新增',
  updated: '更新',
  modified: '修改',
  archived: '已封存',
  deleted: '已刪除',
  unchanged: '無變動',
};

const COMPANY_MAP = {
  // Tech Giants
  google: { company: 'Google', category: '科技大廠' },
  'google-deepmind': { company: 'Google', category: '科技大廠' },
  'google-research': { company: 'Google', category: '科技大廠' },
  googleapis: { company: 'Google', category: '科技大廠' },
  googlechrome: { company: 'Google', category: '科技大廠' },
  tensorflow: { company: 'Google', category: '科技大廠' },
  flutter: { company: 'Google', category: '科技大廠' },
  angular: { company: 'Google', category: '科技大廠' },
  golang: { company: 'Google', category: '科技大廠' },
  kubernetes: { company: 'Google / CNCF', category: '開源基金會' },
  chromium: { company: 'Google', category: '科技大廠' },
  firebase: { company: 'Google', category: '科技大廠' },
  bazelbuild: { company: 'Google', category: '科技大廠' },
  grpc: { company: 'Google / CNCF', category: '開源基金會' },
  jax: { company: 'Google', category: '科技大廠' },
  'jax-ml': { company: 'Google', category: '科技大廠' },

  facebook: { company: 'Meta', category: '科技大廠' },
  facebookresearch: { company: 'Meta', category: '科技大廠' },
  'meta-llama': { company: 'Meta', category: '科技大廠' },
  pytorch: { company: 'Meta / Linux Foundation', category: '科技大廠' },
  facebookincubator: { company: 'Meta', category: '科技大廠' },
  reactwg: { company: 'Meta', category: '科技大廠' },

  microsoft: { company: 'Microsoft', category: '科技大廠' },
  azure: { company: 'Microsoft', category: '科技大廠' },
  dotnet: { company: 'Microsoft', category: '科技大廠' },
  powershell: { company: 'Microsoft', category: '科技大廠' },
  github: { company: 'GitHub / Microsoft', category: '科技大廠' },
  actions: { company: 'GitHub / Microsoft', category: '科技大廠' },

  apple: { company: 'Apple', category: '科技大廠' },
  'ml-explore': { company: 'Apple', category: '科技大廠' },
  swiftlang: { company: 'Apple', category: '科技大廠' },

  nvidia: { company: 'NVIDIA', category: '科技大廠' },
  'nvidia-ai-iot': { company: 'NVIDIA', category: '科技大廠' },
  rapidsai: { company: 'NVIDIA', category: '科技大廠' },
  'triton-inference-server': { company: 'NVIDIA', category: '科技大廠' },
  'nvidia-nemo': { company: 'NVIDIA', category: '科技大廠' },

  aws: { company: 'Amazon / AWS', category: '科技大廠' },
  awslabs: { company: 'Amazon / AWS', category: '科技大廠' },
  amzn: { company: 'Amazon / AWS', category: '科技大廠' },
  'aws-samples': { company: 'Amazon / AWS', category: '科技大廠' },

  alibaba: { company: 'Alibaba / Qwen', category: '科技大廠' },
  qwenlm: { company: 'Alibaba / Qwen', category: '科技大廠' },
  modelscope: { company: 'Alibaba / Qwen', category: '科技大廠' },
  'ant-design': { company: 'Ant Group / Alibaba', category: '科技大廠' },
  bytedance: { company: 'ByteDance', category: '科技大廠' },
  volcengine: { company: 'ByteDance', category: '科技大廠' },
  tencent: { company: 'Tencent', category: '科技大廠' },
  baidu: { company: 'Baidu', category: '科技大廠' },
  paddlepaddle: { company: 'Baidu', category: '科技大廠' },

  // AI Labs & AI-Native Companies
  openai: { company: 'OpenAI', category: 'AI 實驗室' },
  anthropics: { company: 'Anthropic', category: 'AI 實驗室' },
  huggingface: { company: 'Hugging Face', category: 'AI 實驗室' },
  'deepseek-ai': { company: 'DeepSeek', category: 'AI 實驗室' },
  mistralai: { company: 'Mistral AI', category: 'AI 實驗室' },
  'xai-org': { company: 'xAI', category: 'AI 實驗室' },
  'langchain-ai': { company: 'LangChain', category: 'AI 實驗室' },
  'run-llama': { company: 'LlamaIndex', category: 'AI 實驗室' },
  'vllm-project': { company: 'vLLM', category: 'AI 實驗室' },
  ollama: { company: 'Ollama', category: 'AI 實驗室' },
  'ggml-org': { company: 'ggml / llama.cpp', category: 'AI 實驗室' },
  ggerganov: { company: 'ggml / llama.cpp', category: 'AI 實驗室' },
  langgenius: { company: 'Dify', category: 'AI 實驗室' },
  'open-webui': { company: 'Open WebUI', category: 'AI 實驗室' },
  crewaiinc: { company: 'CrewAI', category: 'AI 實驗室' },
  comfyanonymous: { company: 'ComfyUI', category: 'AI 實驗室' },
  'sgl-project': { company: 'SGLang', category: 'AI 實驗室' },
  'modelcontextprotocol': { company: 'Anthropic / MCP', category: 'AI 實驗室' },
  'stability-ai': { company: 'Stability AI', category: 'AI 實驗室' },
  cohere: { company: 'Cohere', category: 'AI 實驗室' },

  // Cloud & Dev Infrastructure
  vercel: { company: 'Vercel', category: '雲端與基礎設施' },
  cloudflare: { company: 'Cloudflare', category: '雲端與基礎設施' },
  supabase: { company: 'Supabase', category: '雲端與基礎設施' },
  hashicorp: { company: 'HashiCorp', category: '雲端與基礎設施' },
  docker: { company: 'Docker', category: '雲端與基礎設施' },
  moby: { company: 'Docker', category: '雲端與基礎設施' },
  grafana: { company: 'Grafana Labs', category: '雲端與基礎設施' },
  elastic: { company: 'Elastic', category: '雲端與基礎設施' },
  redis: { company: 'Redis', category: '雲端與基礎設施' },
  mongodb: { company: 'MongoDB', category: '雲端與基礎設施' },
  clickhouse: { company: 'ClickHouse', category: '雲端與基礎設施' },
  duckdb: { company: 'DuckDB Labs', category: '雲端與基礎設施' },
  postgres: { company: 'PostgreSQL', category: '開源基金會' },
  'n8n-io': { company: 'n8n', category: '商業與自動化' },
  strapi: { company: 'Strapi', category: '商業與自動化' },
  directus: { company: 'Directus', category: '商業與自動化' },
  appwrite: { company: 'Appwrite', category: '雲端與基礎設施' },
  pocketbase: { company: 'PocketBase', category: '雲端與基礎設施' },
  'oven-sh': { company: 'Oven (Bun)', category: '雲端與基礎設施' },
  denoland: { company: 'Deno', category: '雲端與基礎設施' },
  nodejs: { company: 'OpenJS Foundation', category: '開源基金會' },
  tailwindlabs: { company: 'Tailwind Labs', category: '雲端與基礎設施' },
  vitejs: { company: 'Vite / VoidZero', category: '開源社群' },
  vuejs: { company: 'Vue.js', category: '開源社群' },
  sveltejs: { company: 'Svelte', category: '開源社群' },
  'shadcn-ui': { company: 'shadcn', category: '開源社群' },
  astral: { company: 'Astral', category: '雲端與基礎設施' },
  'astral-sh': { company: 'Astral', category: '雲端與基礎設施' },
  jetbrains: { company: 'JetBrains', category: '科技大廠' },
  gitlabhq: { company: 'GitLab', category: '雲端與基礎設施' },
  getsentry: { company: 'Sentry', category: '雲端與基礎設施' },
  posthog: { company: 'PostHog', category: '商業與自動化' },
  datadog: { company: 'Datadog', category: '雲端與基礎設施' },
  traefik: { company: 'Traefik Labs', category: '雲端與基礎設施' },

  // Open Source Foundations & Security & Science
  apache: { company: 'Apache Foundation', category: '開源基金會' },
  torvalds: { company: 'Linux Foundation', category: '開源基金會' },
  cncf: { company: 'CNCF', category: '開源基金會' },
  prometheus: { company: 'CNCF', category: '開源基金會' },
  envoyproxy: { company: 'CNCF', category: '開源基金會' },
  'etcd-io': { company: 'CNCF', category: '開源基金會' },
  mozilla: { company: 'Mozilla', category: '開源基金會' },
  'rust-lang': { company: 'Rust Foundation', category: '開源基金會' },
  python: { company: 'Python Foundation', category: '開源基金會' },
  numpy: { company: 'NumFOCUS / PyData', category: '科研與基金會' },
  scipy: { company: 'NumFOCUS / PyData', category: '科研與基金會' },
  'pandas-dev': { company: 'NumFOCUS / PyData', category: '科研與基金會' },
  'scikit-learn': { company: 'NumFOCUS / PyData', category: '科研與基金會' },
  matplotlib: { company: 'NumFOCUS / PyData', category: '科研與基金會' },
  jupyter: { company: 'Project Jupyter', category: '科研與基金會' },
  jupyterlab: { company: 'Project Jupyter', category: '科研與基金會' },
  broadinstitute: { company: 'Broad Institute', category: '科研與基金會' },
  'nextflow-io': { company: 'Seqera / Nextflow', category: '科研與基金會' },
  bioconductor: { company: 'Bioconductor', category: '科研與基金會' },
  'scverse': { company: 'scverse', category: '科研與基金會' },
  'rdkit': { company: 'RDKit', category: '科研與基金會' },
  'deepchem': { company: 'DeepChem', category: '科研與基金會' },
  'openmm': { company: 'OpenMM / Stanford', category: '科研與基金會' },
  'astropy': { company: 'Astropy', category: '科研與基金會' },
  'sympy': { company: 'SymPy', category: '科研與基金會' },
  'julialang': { company: 'JuliaLang', category: '科研與基金會' },

  // Security
  owasp: { company: 'OWASP', category: '資安組織' },
  projectdiscovery: { company: 'ProjectDiscovery', category: '資安組織' },
  rapid7: { company: 'Rapid7', category: '資安組織' },
  mitre: { company: 'MITRE', category: '資安組織' },
  'mitre-attack': { company: 'MITRE', category: '資安組織' },
  'nationalsecurityagency': { company: 'NSA', category: '資安組織' },
  'gchq': { company: 'GCHQ', category: '資安組織' },
  'trailofbits': { company: 'Trail of Bits', category: '資安組織' },
  'aquasecurity': { company: 'Aqua Security', category: '資安組織' },
  'wazuh': { company: 'Wazuh', category: '資安組織' },

  // Enterprise / Consumer Tech
  netflix: { company: 'Netflix', category: '科技大廠' },
  uber: { company: 'Uber', category: '科技大廠' },
  airbnb: { company: 'Airbnb', category: '科技大廠' },
  stripe: { company: 'Stripe', category: '商業與自動化' },
  shopify: { company: 'Shopify', category: '商業與自動化' },
  excalidraw: { company: 'Excalidraw', category: '商業與自動化' },
  penpot: { company: 'Penpot', category: '商業與自動化' },
  calcom: { company: 'Cal.com', category: '商業與自動化' },
  frappe: { company: 'Frappe / ERPNext', category: '商業與自動化' },
  odoo: { company: 'Odoo', category: '商業與自動化' },
  mattermost: { company: 'Mattermost', category: '商業與自動化' },
  nocodb: { company: 'NocoDB', category: '商業與自動化' },
  appsmithorg: { company: 'Appsmith', category: '商業與自動化' },
  tooljet: { company: 'ToolJet', category: '商業與自動化' },
  logseq: { company: 'Logseq', category: '商業與自動化' },
  affine: { company: 'AFFiNE', category: '商業與自動化' },
  toeverything: { company: 'AFFiNE', category: '商業與自動化' },

  // Graphics / Games / Web3
  godotengine: { company: 'Godot Foundation', category: '開源基金會' },
  blender: { company: 'Blender Foundation', category: '開源基金會' },
  mrdoob: { company: 'Three.js', category: '開源社群' },
  ffmpeg: { company: 'FFmpeg', category: '開源基金會' },
  obsproject: { company: 'OBS Project', category: '開源基金會' },
  ethereum: { company: 'Ethereum Foundation', category: '開源基金會' },
  'solana-labs': { company: 'Solana', category: 'Web3 組織' },
  'anza-xyz': { company: 'Solana / Anza', category: 'Web3 組織' },
  bitcoin: { company: 'Bitcoin Core', category: 'Web3 組織' },
  openzeppelin: { company: 'OpenZeppelin', category: 'Web3 組織' },
  foundry: { company: 'Paradigm / Foundry', category: 'Web3 組織' },
  'foundry-rs': { company: 'Paradigm / Foundry', category: 'Web3 組織' },
};

const CLASSIFICATION_RULES = [
  // Education / Curated lists (check before generic matches when explicitly awesome/book/roadmap)
  {
    subject: '教育 / 精選資源',
    useCase: '技術教程、面試與 Awesome 清單',
    score: (text, topics, repo) => {
      let s = 0;
      if (topics.some((t) => ['awesome', 'awesome-list', 'roadmap', 'interview', 'books', 'tutorial', 'education', 'algorithms', 'leetcode', 'system-design'].includes(t))) s += 9;
      if (/\b(awesome[- ]|curated list|roadmap|free programming books|coding interview|system design primer|public apis|learn |tutorial|cheatsheet|cheat sheet)\b/.test(text)) s += 10;
      if (/^awesome/.test((repo.name || '').toLowerCase())) s += 12;
      return s;
    },
  },

  // AI / LLM / ML rules
  {
    subject: 'AI / LLM / ML',
    useCase: 'AI Agent 與工作流',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['ai-agent', 'ai-agents', 'agent', 'agents', 'autonomous-agents', 'mcp', 'model-context-protocol', 'multi-agent', 'agentic-ai', 'llm-agent', 'coding-agent'].includes(t))) s += 12;
      if (/\b(ai agent|agents? framework|multi-agent|agentic|autonomous agent|model context protocol|mcp server|langchain|langgraph|autogen|crewai|dify|browser[- ]use|claude code|codex|coding assistant|copilot)\b/.test(text)) s += 11;
      return s;
    },
  },
  {
    subject: 'AI / LLM / ML',
    useCase: 'RAG 與知識檢索',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['rag', 'vector-database', 'vector-search', 'embeddings', 'retrieval-augmented-generation', 'knowledge-graph'].includes(t))) s += 11;
      if (/\b(rag\b|retrieval[- ]augmented|vector database|vector search|semantic search|llamaindex|qdrant|milvus|weaviate|chroma|faiss|embedding model)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: 'AI / LLM / ML',
    useCase: '多模態與生成式 AI',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['stable-diffusion', 'diffusion', 'text-to-image', 'text-to-video', 'text-to-speech', 'tts', 'speech-recognition', 'whisper', 'computer-vision', 'multimodal', 'ocr', 'comfyui'].includes(t))) s += 11;
      if (/\b(stable diffusion|diffusion model|text-to-image|text-to-video|text-to-speech|speech-to-text|whisper|comfyui|multimodal|vision[- ]language|yolo|object detection|image generation|voice cloning)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: 'AI / LLM / ML',
    useCase: 'LLM 模型與推論',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['llm', 'llms', 'large-language-models', 'llama', 'gpt', 'chatgpt', 'inference', 'vllm', 'ollama', 'ggml', 'qwen', 'deepseek', 'gemma', 'mistral', 'transformers'].includes(t))) s += 11;
      if (/\b(llm|large language model|language model|vllm|ollama|llama\.cpp|sglang|tensorrt-llm|deepseek|qwen|gemma|mistral|open-webui|chatbot|inference engine|tokeniz)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: 'AI / LLM / ML',
    useCase: '深度學習與訓練框架',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['deep-learning', 'machine-learning', 'pytorch', 'tensorflow', 'keras', 'jax', 'fine-tuning', 'reinforcement-learning', 'neural-network', 'mlops', 'mlx'].includes(t))) s += 10;
      if (/\b(deep learning|machine learning|neural network|pytorch|tensorflow|keras|fine-tun|lora\b|rlhf|reinforcement learning|deepspeed|megatron|huggingface|transformers|scikit-learn|xgboost|lightgbm|onnx|mlops)\b/.test(text)) s += 9;
      return s;
    },
  },

  // Scientific Research / Data / Bio & Medical
  {
    subject: '科學研究 / 數據分析',
    useCase: '生物資訊與醫療 AI',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['bioinformatics', 'genomics', 'biology', 'computational-biology', 'healthcare', 'medical', 'medical-imaging', 'cheminformatics', 'drug-discovery', 'protein', 'alphafold', 'single-cell', 'neuroscience', 'chemistry'].includes(t))) s += 13;
      if (/\b(bioinformatics|genomics|proteomics|single-cell|alphafold|protein folding|molecular dynamics|drug discovery|cheminformatics|rdkit|medical imaging|clinical|biomedical|dna|rna-seq|nextflow|bioconductor|fhir|dicom)\b/.test(text)) s += 12;
      return s;
    },
  },
  {
    subject: '科學研究 / 數據分析',
    useCase: '科學計算與數理建模',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['scientific-computing', 'science', 'physics', 'mathematics', 'math', 'astronomy', 'quantum-computing', 'simulation', 'numerical', 'geospatial', 'gis', 'climate'].includes(t))) s += 11;
      if (/\b(scientific computing|numerical|symbolic math|numpy|scipy|sympy|astropy|quantum computing|qiskit|finite element|differential equation|matlab|julia|simulation|geospatial|earth observation)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '科學研究 / 數據分析',
    useCase: '數據工程與視覺化 BI',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['data-science', 'data-analysis', 'data-visualization', 'analytics', 'bi', 'business-intelligence', 'etl', 'data-engineering', 'apache-spark', 'jupyter', 'pandas', 'polars', 'charts'].includes(t))) s += 10;
      if (/\b(data analysis|data science|data visualization|business intelligence|dashboard|superset|metabase|echarts|d3\.js|plotly|matplotlib|pandas|polars|apache spark|airflow|dbt\b|duckdb|jupyter|lakehouse|iceberg|parquet)\b/.test(text)) s += 9;
      return s;
    },
  },

  // Cybersecurity & Systems / OS / Compilers / Hardware
  {
    subject: '網絡安全 / 系統底層',
    useCase: '滲透測試與安全防禦',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['security', 'cybersecurity', 'pentesting', 'penetration-testing', 'vulnerability', 'infosec', 'red-team', 'blue-team', 'devsecops', 'appsec', 'malware', 'ctf', 'reverse-engineering', 'siem', 'ids', 'waf', 'osint'].includes(t))) s += 12;
      if (/\b(penetration testing|pentest|vulnerability scanner|cybersecurity|security scanner|exploit|metasploit|nuclei|nmap|burp|owasp|reverse engineering|ghidra|wireshark|trivy|siem|wazuh|osint|malware analysis|red team|threat intelligence)\b/.test(text)) s += 11;
      return s;
    },
  },
  {
    subject: '網絡安全 / 系統底層',
    useCase: '密碼學與隱私安全',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['cryptography', 'encryption', 'privacy', 'password-manager', 'vpn', 'wireguard', 'zero-trust', 'authentication', 'oauth', 'tls', 'ssl'].includes(t))) s += 10;
      if (/\b(cryptography|encryption|password manager|bitwarden|vaultwarden|wireguard|tailscale|openssl|tls|zero-trust|keycloak|authentik|privacy|tor\b)\b/.test(text)) s += 9;
      return s;
    },
  },
  {
    subject: '網絡安全 / 系統底層',
    useCase: '作業系統與核心',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['operating-system', 'kernel', 'linux', 'os', 'virtualization', 'hypervisor', 'filesystem', 'wsl', 'systemd', 'ebpf'].includes(t))) s += 11;
      if (/\b(operating system|linux kernel|os kernel|hypervisor|virtual machine|qemu|kvm|ebpf|systemd|bootloader|filesystem|microkernel)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '網絡安全 / 系統底層',
    useCase: '程式語言與編譯器',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['compiler', 'programming-language', 'interpreter', 'llvm', 'webassembly', 'wasm', 'runtime', 'jvm', 'rust', 'zig', 'golang', 'swift'].includes(t)) && /\b(compiler|programming language|interpreter|virtual machine|llvm|webassembly|language runtime|standard library|parser|type checker|transpiler)\b/.test(text)) s += 11;
      if (/\b(the go programming language|the rust programming language|typescript is a superset|python programming language|zig programming language|llvm project|v8 javascript|bun\b.*runtime|deno\b.*runtime|cpython|swift programming language|gcc|clang|swc|esbuild|oxc)\b/.test(text)) s += 11;
      return s;
    },
  },
  {
    subject: '網絡安全 / 系統底層',
    useCase: '硬體、物聯網與嵌入式',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['embedded', 'iot', 'hardware', 'arduino', 'esp32', 'raspberry-pi', 'robotics', 'ros', 'fpga', 'firmware', 'risc-v', 'home-automation', 'microcontroller'].includes(t))) s += 11;
      if (/\b(embedded|microcontroller|arduino|esp32|raspberry pi|firmware|robotics|ros2|fpga|risc-v|home assistant|smart home|iot platform|pcb|verilog|kicad)\b/.test(text)) s += 10;
      return s;
    },
  },

  // Cloud / DevOps / Infrastructure
  {
    subject: '雲端 / DevOps / 基礎設施',
    useCase: '數據庫與存儲引擎',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['database', 'sql', 'nosql', 'postgresql', 'mysql', 'redis', 'sqlite', 'timeseries', 'distributed-database', 'storage', 'object-storage', 'search-engine', 'elasticsearch', 'clickhouse'].includes(t))) s += 11;
      if (/\b(database|rdbms|nosql|postgresql|postgres|mysql|sqlite|redis|valkey|mongodb|clickhouse|elasticsearch|meilisearch|typesense|supabase|pocketbase|minio|ceph|tidb|cockroachdb|neo4j|surrealdb|timescaledb|key-value store|storage engine)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '雲端 / DevOps / 基礎設施',
    useCase: '容器與雲原生調度',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['kubernetes', 'k8s', 'docker', 'containers', 'cloud-native', 'helm', 'service-mesh', 'serverless', 'cloud', 'terraform', 'iac', 'infrastructure-as-code', 'paas'].includes(t))) s += 11;
      if (/\b(kubernetes|docker|container runtime|cloud native|terraform|opentofu|pulumi|ansible|helm chart|istio|envoy|k3s|podman|coolify|dokploy|serverless|cloudflare workers)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '雲端 / DevOps / 基礎設施',
    useCase: '監控、日誌與網路代理',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['monitoring', 'observability', 'logging', 'metrics', 'tracing', 'opentelemetry', 'proxy', 'reverse-proxy', 'load-balancer', 'networking', 'dns', 'cdn', 'messaging', 'kafka'].includes(t))) s += 10;
      if (/\b(observability|monitoring|prometheus|grafana|opentelemetry|sentry|uptime kuma|reverse proxy|nginx|caddy|traefik|haproxy|frp\b|kafka|rabbitmq|nats\b|message broker|dns server|adguard|pi-hole)\b/.test(text)) s += 9;
      return s;
    },
  },
  {
    subject: '雲端 / DevOps / 基礎設施',
    useCase: 'CI/CD 與自動化運維',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['ci', 'cd', 'ci-cd', 'devops', 'gitops', 'github-actions', 'deployment', 'build-tool', 'monorepo'].includes(t))) s += 9;
      if (/\b(ci\/cd|gitops|argocd|jenkins|github actions|gitlab runner|bazel|turborepo|nx\b|build system|deployment platform)\b/.test(text)) s += 9;
      return s;
    },
  },

  // Blockchain / Web3
  {
    subject: '區塊鏈 / Web3',
    useCase: '智能合約與去中心化協議',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['blockchain', 'ethereum', 'bitcoin', 'solana', 'web3', 'solidity', 'smart-contracts', 'defi', 'cryptocurrency', 'zkp', 'zero-knowledge'].includes(t))) s += 12;
      if (/\b(blockchain|ethereum|bitcoin|solana|smart contract|solidity|web3|defi|cryptocurrency|foundry|hardhat|openzeppelin|zero-knowledge|evm\b)\b/.test(text)) s += 11;
      return s;
    },
  },

  // Games / 3D / Multimedia
  {
    subject: '遊戲 / 圖形與多媒體',
    useCase: '遊戲引擎與 3D 渲染',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['game-engine', 'gamedev', 'game-development', '3d', 'webgl', 'webgpu', 'opengl', 'vulkan', 'graphics', 'blender', 'godot', 'shader', 'raytracing', 'emulator'].includes(t))) s += 11;
      if (/\b(game engine|godot|bevy|three\.js|babylon\.js|blender|3d engine|ray tracing|vulkan|webgpu|webgl|shader|physics engine|emulator)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '遊戲 / 圖形與多媒體',
    useCase: '音視頻與圖像處理',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['video', 'audio', 'ffmpeg', 'streaming', 'media', 'image-processing', 'opencv', 'webrtc', 'music', 'video-editor', 'photo'].includes(t))) s += 10;
      if (/\b(ffmpeg|obs studio|yt-dlp|youtube-dl|vlc|media server|jellyfin|immich|opencv|video editor|screen recorder|streaming server|webrtc|audio synthesis|image processing|sharp\b|imagemagick)\b/.test(text)) s += 10;
      return s;
    },
  },

  // Design / Productivity / Business Apps
  {
    subject: '設計 / 生產力 / 商業應用',
    useCase: '自動化與個人生產力',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['workflow-automation', 'automation', 'productivity', 'note-taking', 'knowledge-base', 'pkm', 'markdown', 'self-hosted', 'rss', 'calendar', 'chat', 'collaboration'].includes(t))) s += 10;
      if (/\b(workflow automation|n8n\b|activepieces|note-taking|knowledge base|second brain|logseq|affine|appflowy|outline|joplin|obsidian|self-hosted|bookmark|rss reader|cal\.com|scheduling|team chat|mattermost|rocketchat|element)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '設計 / 生產力 / 商業應用',
    useCase: '商業應用、ERP 與低代碼',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['low-code', 'no-code', 'erp', 'crm', 'ecommerce', 'cms', 'headless-cms', 'saas', 'project-management', 'helpdesk', 'invoicing', 'fintech', 'stripe'].includes(t))) s += 11;
      if (/\b(low-code|no-code|erp\b|erpnext|odoo|crm\b|twenty\b|headless cms|strapi|directus|payload|ghost\b|wordpress|e-commerce|medusa|saleor|nocodb|baserow|appsmith|tooljet|budibase|plane\b|openproject|chatwoot|posthog|plausible|umami)\b/.test(text)) s += 10;
      return s;
    },
  },
  {
    subject: '設計 / 生產力 / 商業應用',
    useCase: '設計系統與創作工具',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['design', 'design-system', 'whiteboard', 'diagram', 'icons', 'svg', 'ui-design', 'figma', 'canvas', 'typography', 'animation'].includes(t))) s += 10;
      if (/\b(whiteboard|excalidraw|tldraw|penpot|mermaid|diagramming|icon library|lucide|heroicons|design tool|prototyping|design system|drawing app|figma)\b/.test(text)) s += 9;
      return s;
    },
  },

  // Software Development / Full-stack
  {
    subject: '軟件開發 / 全端',
    useCase: '前端框架與 UI 元件',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['react', 'vue', 'nextjs', 'svelte', 'angular', 'frontend', 'ui', 'css', 'tailwindcss', 'components', 'component-library', 'astro', 'remix', 'nuxt', 'solidjs', 'htmx'].includes(t))) s += 10;
      if (/\b(react|next\.js|vue\.js|nuxt|svelte|angular|tailwind css|shadcn|radix|mui|ant design|chakra|storybook|vite|webpack|astro|solidjs|htmx|ui component|frontend framework|web components)\b/.test(text)) s += 9;
      return s;
    },
  },
  {
    subject: '軟件開發 / 全端',
    useCase: '移動端與跨平台開發',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['mobile', 'ios', 'android', 'flutter', 'react-native', 'electron', 'tauri', 'desktop', 'cross-platform', 'swiftui', 'kotlin-multiplatform'].includes(t))) s += 10;
      if (/\b(flutter|react native|expo\b|electron|tauri|ios app|android app|cross-platform|desktop app|swiftui|capacitor|ionic|maui)\b/.test(text)) s += 9;
      return s;
    },
  },
  {
    subject: '軟件開發 / 全端',
    useCase: '後端與 API 框架',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['backend', 'web-framework', 'api', 'rest-api', 'graphql', 'microservices', 'fastapi', 'django', 'nestjs', 'spring-boot', 'express', 'hono', 'rails', 'laravel', 'gin', 'actix'].includes(t))) s += 10;
      if (/\b(web framework|backend framework|fastapi|django|flask|express|nestjs|hono|fastify|spring boot|ruby on rails|laravel|gin\b|fiber\b|actix|axum|graphql|grpc|trpc|openapi|swagger|orm\b|prisma|drizzle)\b/.test(text)) s += 9;
      return s;
    },
  },
  {
    subject: '軟件開發 / 全端',
    useCase: '開發者 CLI 與編輯器',
    score: (text, topics) => {
      let s = 0;
      if (topics.some((t) => ['cli', 'terminal', 'editor', 'ide', 'neovim', 'vim', 'vscode', 'shell', 'git', 'testing', 'playwright', 'devtools', 'package-manager', 'linter', 'formatter'].includes(t))) s += 10;
      if (/\b(code editor|vs code|vscode|neovim|zed\b|terminal emulator|alacritty|wezterm|ghostty|tmux|oh-my-zsh|starship|ripgrep|fzf|bat\b|lazygit|playwright|cypress|puppeteer|selenium|git client|package manager|linter|formatter|ruff|biome|prettier|eslint|curl|httpie|bruno|hoppscotch)\b/.test(text)) s += 9;
      return s;
    },
  },
];

export function normalizeRepoKey(fullName) {
  return String(fullName || '')
    .trim()
    .toLowerCase()
    .replace(/\//g, '__')
    .replace(/[^a-z0-9._-]/g, '_');
}

export function resolveCompany(ownerLogin, ownerType = 'Organization') {
  const key = String(ownerLogin || '').trim().toLowerCase();
  if (COMPANY_MAP[key]) {
    return {
      company: COMPANY_MAP[key].company,
      companyCategory: COMPANY_MAP[key].category,
    };
  }
  if (ownerType === 'Organization') {
    return {
      company: ownerLogin || '開源組織',
      companyCategory: '開源組織',
    };
  }
  return {
    company: '獨立開發者 / 社群',
    companyCategory: '開源社群',
  };
}

export function classifyRepository(rawRepo, hintSubject = '') {
  const topics = Array.isArray(rawRepo.topics)
    ? rawRepo.topics.map((t) => String(t).toLowerCase()).slice(0, 20)
    : [];
  const fullName = rawRepo.full_name || rawRepo.fullName || '';
  const name = rawRepo.name || fullName.split('/')[1] || '';
  const owner = rawRepo.owner?.login || rawRepo.owner || fullName.split('/')[0] || '';
  const ownerType = rawRepo.owner?.type || rawRepo.ownerType || 'User';
  const description = (rawRepo.description || '').trim();
  const language = rawRepo.language || 'Unknown';

  const text = `${fullName} ${description} ${topics.join(' ')} ${language}`.toLowerCase();

  let best = { subject: '', useCase: '', score: 0 };
  for (const rule of CLASSIFICATION_RULES) {
    const s = rule.score(text, topics, { name, owner, language });
    if (s > best.score) {
      best = { subject: rule.subject, useCase: rule.useCase, score: s };
    }
  }

  // Fallback heuristics if no strong rule matched
  if (best.score < 5) {
    if (hintSubject && SUBJECTS.includes(hintSubject)) {
      best.subject = hintSubject;
      best.useCase = defaultUseCaseForSubject(hintSubject);
    } else if (['Jupyter Notebook', 'R', 'Julia', 'MATLAB', 'Fortran'].includes(language)) {
      best.subject = '科學研究 / 數據分析';
      best.useCase = '科學計算與數理建模';
    } else if (['Solidity', 'Move', 'Cairo'].includes(language)) {
      best.subject = '區塊鏈 / Web3';
      best.useCase = '智能合約與去中心化協議';
    } else if (['Swift', 'Kotlin', 'Dart', 'Objective-C'].includes(language)) {
      best.subject = '軟件開發 / 全端';
      best.useCase = '移動端與跨平台開發';
    } else if (['TypeScript', 'JavaScript', 'Vue', 'Svelte', 'HTML', 'CSS'].includes(language)) {
      best.subject = '軟件開發 / 全端';
      best.useCase = '前端框架與 UI 元件';
    } else if (['C', 'C++', 'Assembly', 'Zig', 'Verilog'].includes(language)) {
      best.subject = '網絡安全 / 系統底層';
      best.useCase = '程式語言與編譯器';
    } else if (['HCL', 'Dockerfile', 'Shell', 'Nix'].includes(language)) {
      best.subject = '雲端 / DevOps / 基礎設施';
      best.useCase = 'CI/CD 與自動化運維';
    } else {
      best.subject = '軟件開發 / 全端';
      best.useCase = '開發者 CLI 與編輯器';
    }
  }

  const { company, companyCategory } = resolveCompany(owner, ownerType);

  // Derived descriptive tags for filtering & quick scanning
  const tags = new Set();
  if ((rawRepo.stargazers_count ?? rawRepo.stars ?? 0) >= 50000) tags.add('殿堂級 50k+');
  else if ((rawRepo.stargazers_count ?? rawRepo.stars ?? 0) >= 10000) tags.add('高星熱門 10k+');
  if (companyCategory === '科技大廠') tags.add('大廠官方');
  if (companyCategory === 'AI 實驗室') tags.add('AI 實驗室');
  if (rawRepo.archived) tags.add('已封存');
  if (rawRepo.is_template) tags.add('專案範本');
  for (const t of topics.slice(0, 6)) tags.add(t);

  return {
    subject: best.subject,
    useCase: best.useCase,
    company,
    companyCategory,
    tags: Array.from(tags).slice(0, 12),
  };
}

function defaultUseCaseForSubject(subject) {
  const map = {
    'AI / LLM / ML': '深度學習與訓練框架',
    '軟件開發 / 全端': '後端與 API 框架',
    '雲端 / DevOps / 基礎設施': '容器與雲原生調度',
    '網絡安全 / 系統底層': '滲透測試與安全防禦',
    '科學研究 / 數據分析': '科學計算與數理建模',
    '設計 / 生產力 / 商業應用': '自動化與個人生產力',
    '遊戲 / 圖形與多媒體': '遊戲引擎與 3D 渲染',
    '區塊鏈 / Web3': '智能合約與去中心化協議',
    '教育 / 精選資源': '技術教程、面試與 Awesome 清單',
  };
  return map[subject] || '開發者 CLI 與編輯器';
}

export function normalizeGitHubRepo(rawRepo, options = {}) {
  const nowIso = options.nowIso || new Date().toISOString();
  const fullName = rawRepo.full_name || rawRepo.fullName || '';
  const owner = rawRepo.owner?.login || rawRepo.owner || fullName.split('/')[0] || '';
  const name = rawRepo.name || fullName.split('/')[1] || '';
  const repoKey = normalizeRepoKey(fullName);
  const cls = classifyRepository(rawRepo, options.hintSubject || '');

  const licenseName =
    typeof rawRepo.license === 'string'
      ? rawRepo.license
      : rawRepo.license?.spdx_id && rawRepo.license.spdx_id !== 'NOASSERTION'
        ? rawRepo.license.spdx_id
        : rawRepo.license?.name || 'None';

  const topics = Array.isArray(rawRepo.topics)
    ? Array.from(new Set(rawRepo.topics.map((t) => String(t).toLowerCase()))).sort().slice(0, 20)
    : [];

  return {
    repoKey,
    githubId: Number(rawRepo.id || rawRepo.githubId || 0),
    fullName,
    name,
    owner,
    ownerAvatar: rawRepo.owner?.avatar_url || rawRepo.ownerAvatar || '',
    ownerType: rawRepo.owner?.type || rawRepo.ownerType || 'User',
    htmlUrl: rawRepo.html_url || rawRepo.htmlUrl || `https://github.com/${fullName}`,
    homepage: (rawRepo.homepage || '').trim().slice(0, 400),
    description: (rawRepo.description || '').trim().slice(0, 1500),
    subject: cls.subject,
    useCase: cls.useCase,
    company: cls.company,
    companyCategory: cls.companyCategory,
    language: rawRepo.language || 'Unknown',
    license: licenseName,
    topics,
    tags: cls.tags,
    stars: Number(rawRepo.stargazers_count ?? rawRepo.stars ?? 0),
    starsDelta: 0,
    forks: Number(rawRepo.forks_count ?? rawRepo.forks ?? 0),
    openIssues: Number(rawRepo.open_issues_count ?? rawRepo.openIssues ?? 0),
    watchers: Number(rawRepo.subscribers_count ?? rawRepo.watchers_count ?? rawRepo.watchers ?? 0),
    defaultBranch: rawRepo.default_branch || rawRepo.defaultBranch || 'main',
    latestRelease: options.latestRelease || rawRepo.latestRelease || '',
    status: rawRepo.archived ? 'archived' : 'active',
    lastChangeType: 'added',
    lastChangeSummary: '首次納入索引',
    lastChanges: [],
    sourceType: options.sourceType || rawRepo.sourceType || 'catalog',
    archived: Boolean(rawRepo.archived),
    disabled: Boolean(rawRepo.disabled),
    createdAt: rawRepo.created_at || rawRepo.createdAt || nowIso,
    updatedAt: rawRepo.updated_at || rawRepo.updatedAt || nowIso,
    pushedAt: rawRepo.pushed_at || rawRepo.pushedAt || rawRepo.updated_at || nowIso,
    firstSeenAt: nowIso,
    lastScannedAt: nowIso,
    lastChangedAt: nowIso,
    deletedAt: '',
  };
}

/**
 * Compare previous snapshot vs new GitHub snapshot (or null if 404/deleted).
 * Produces updated repository record AND an optional ChangeLog entry.
 */
export function diffRepository(prev, next, scanRunId, nowIso = new Date().toISOString()) {
  // Case 1: Newly discovered repository
  if (!prev && next) {
    const record = {
      ...next,
      firstSeenAt: nowIso,
      lastScannedAt: nowIso,
      lastChangedAt: nowIso,
      lastChangeType: next.archived ? 'archived' : 'added',
      lastChangeSummary: `新收錄開源項目（${next.subject} · ${next.company} · ★ ${next.stars.toLocaleString()}）`,
      lastChanges: [
        {
          field: 'status',
          label: '新增收錄',
          before: '',
          after: next.fullName,
        },
      ],
      starsDelta: 0,
    };
    const changeLog = {
      scanRunId,
      repoKey: record.repoKey,
      fullName: record.fullName,
      htmlUrl: record.htmlUrl,
      subject: record.subject,
      useCase: record.useCase,
      company: record.company,
      language: record.language,
      changeType: record.lastChangeType,
      summary: record.lastChangeSummary,
      changes: record.lastChanges,
      stars: record.stars,
      starsDelta: 0,
      detectedAt: nowIso,
    };
    return { record, changeLog, changeType: record.lastChangeType };
  }

  // Case 2: Previously active/archived repo now returns 404 (deleted / made private / renamed away)
  if (prev && !next) {
    if (prev.status === 'deleted') {
      return {
        record: {
          ...prev,
          lastScannedAt: nowIso,
          lastChangeType: 'deleted',
        },
        changeLog: null,
        changeType: 'unchanged',
      };
    }
    const changes = [
      {
        field: 'status',
        label: '專案狀態',
        before: prev.status || 'active',
        after: 'deleted',
      },
    ];
    const summary = '偵測到專案已刪除、轉為私密或無效 (GitHub 404)';
    const record = {
      ...prev,
      status: 'deleted',
      lastChangeType: 'deleted',
      lastChangeSummary: summary,
      lastChanges: changes,
      lastScannedAt: nowIso,
      lastChangedAt: nowIso,
      deletedAt: nowIso,
    };
    const changeLog = {
      scanRunId,
      repoKey: record.repoKey,
      fullName: record.fullName,
      htmlUrl: record.htmlUrl,
      subject: record.subject,
      useCase: record.useCase,
      company: record.company,
      language: record.language,
      changeType: 'deleted',
      summary,
      changes,
      stars: record.stars,
      starsDelta: 0,
      detectedAt: nowIso,
    };
    return { record, changeLog, changeType: 'deleted' };
  }

  // Case 3: Both prev and next exist — compare metadata modifications & code/activity updates
  const modChanges = [];
  const updateChanges = [];
  const starsDelta = (next.stars || 0) - (prev.stars || 0);

  if (prev.status === 'deleted') {
    modChanges.push({ field: 'status', label: '狀態恢復', before: 'deleted', after: next.archived ? 'archived' : 'active' });
  }
  if (prev.fullName !== next.fullName) {
    modChanges.push({ field: 'fullName', label: '專案更名', before: prev.fullName, after: next.fullName });
  }
  if ((prev.description || '') !== (next.description || '')) {
    modChanges.push({
      field: 'description',
      label: '簡介修改',
      before: (prev.description || '(空)').slice(0, 140),
      after: (next.description || '(空)').slice(0, 140),
    });
  }
  if ((prev.license || 'None') !== (next.license || 'None')) {
    modChanges.push({
      field: 'license',
      label: '授權條款修改',
      before: prev.license || 'None',
      after: next.license || 'None',
    });
  }
  if ((prev.homepage || '') !== (next.homepage || '')) {
    modChanges.push({
      field: 'homepage',
      label: '官網連結修改',
      before: prev.homepage || '(無)',
      after: next.homepage || '(無)',
    });
  }
  if ((prev.defaultBranch || '') !== (next.defaultBranch || '')) {
    modChanges.push({
      field: 'defaultBranch',
      label: '預設分支修改',
      before: prev.defaultBranch || '',
      after: next.defaultBranch || '',
    });
  }
  if ((prev.language || 'Unknown') !== (next.language || 'Unknown')) {
    modChanges.push({
      field: 'language',
      label: '主要語言變更',
      before: prev.language || 'Unknown',
      after: next.language || 'Unknown',
    });
  }

  const prevTopics = JSON.stringify((prev.topics || []).slice().sort());
  const nextTopics = JSON.stringify((next.topics || []).slice().sort());
  if (prevTopics !== nextTopics) {
    const addedT = (next.topics || []).filter((t) => !(prev.topics || []).includes(t));
    const removedT = (prev.topics || []).filter((t) => !(next.topics || []).includes(t));
    modChanges.push({
      field: 'topics',
      label: '標籤修改',
      before: removedT.length ? `移除: ${removedT.slice(0, 5).join(', ')}` : '原標籤',
      after: addedT.length ? `新增: ${addedT.slice(0, 5).join(', ')}` : '已精簡標籤',
    });
  }

  let becameArchived = false;
  if (Boolean(prev.archived) !== Boolean(next.archived)) {
    becameArchived = Boolean(next.archived);
    modChanges.push({
      field: 'archived',
      label: becameArchived ? '專案已封存' : '解除封存',
      before: prev.archived ? 'archived' : 'active',
      after: next.archived ? 'archived' : 'active',
    });
  }

  if (next.pushedAt && prev.pushedAt && next.pushedAt !== prev.pushedAt) {
    updateChanges.push({
      field: 'pushedAt',
      label: '程式碼提交更新',
      before: prev.pushedAt.slice(0, 10),
      after: next.pushedAt.slice(0, 10),
    });
  }
  if (next.latestRelease && next.latestRelease !== prev.latestRelease) {
    updateChanges.push({
      field: 'latestRelease',
      label: '新版本發佈',
      before: prev.latestRelease || '(無)',
      after: next.latestRelease,
    });
  }
  if (Math.abs(starsDelta) >= 1) {
    updateChanges.push({
      field: 'stars',
      label: '星數變化',
      before: String(prev.stars || 0),
      after: `${next.stars} (${starsDelta > 0 ? '+' : ''}${starsDelta})`,
    });
  }

  const allChanges = [...modChanges, ...updateChanges].slice(0, 8);
  let changeType = 'unchanged';
  if (becameArchived) {
    changeType = 'archived';
  } else if (modChanges.length > 0) {
    changeType = 'modified';
  } else if (updateChanges.length > 0) {
    changeType = 'updated';
  }

  const summary =
    changeType === 'unchanged'
      ? prev.lastChangeSummary || '最近掃描無變動'
      : allChanges.map((c) => c.label).join(' · ');

  const record = {
    ...next,
    firstSeenAt: prev.firstSeenAt || nowIso,
    lastScannedAt: nowIso,
    lastChangedAt: changeType === 'unchanged' ? (prev.lastChangedAt || prev.firstSeenAt || nowIso) : nowIso,
    lastChangeType: changeType,
    lastChangeSummary: summary,
    lastChanges: changeType === 'unchanged' ? (prev.lastChanges || []) : allChanges,
    starsDelta,
    sourceType: prev.sourceType === 'custom' ? 'custom' : next.sourceType,
    deletedAt: '',
  };

  if (changeType === 'unchanged') {
    return { record, changeLog: null, changeType: 'unchanged' };
  }

  const changeLog = {
    scanRunId,
    repoKey: record.repoKey,
    fullName: record.fullName,
    htmlUrl: record.htmlUrl,
    subject: record.subject,
    useCase: record.useCase,
    company: record.company,
    language: record.language,
    changeType,
    summary,
    changes: allChanges,
    stars: record.stars,
    starsDelta,
    detectedAt: nowIso,
  };

  return { record, changeLog, changeType };
}
