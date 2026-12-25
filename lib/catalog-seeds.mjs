/**
 * Comprehensive discovery query matrix covering ALL major open-source domains,
 * high-star projects, major tech companies/orgs, and freshly surging GitHub projects.
 *
 * Note: GitHub Search API does not support parentheses around `topic:` or `org:` qualifiers.
 * Multiple `org:` qualifiers separated by spaces are OR'd natively by GitHub Search.
 */

export const DISCOVERY_QUERIES = [
  // 1. Global Hall of Fame & Top Starred across GitHub
  { label: '全站殿堂級開源 (60k+)', q: 'stars:>60000 is:public', sort: 'stars', perPage: 60, hintSubject: '' },
  { label: '全站高星熱門開源 (30k–60k)', q: 'stars:30000..60000 is:public', sort: 'stars', perPage: 60, hintSubject: '' },

  // 2. AI / LLM / Machine Learning / Agents / RAG / Multimodal
  { label: 'AI / LLM 核心模型與推論', q: 'topic:llm stars:>2500 is:public', sort: 'stars', perPage: 40, hintSubject: 'AI / LLM / ML' },
  { label: 'AI Agents 與自主工作流', q: 'topic:ai-agents stars:>800 is:public', sort: 'stars', perPage: 35, hintSubject: 'AI / LLM / ML' },
  { label: 'MCP 與工具協定生態', q: 'topic:mcp stars:>500 is:public', sort: 'stars', perPage: 25, hintSubject: 'AI / LLM / ML' },
  { label: 'RAG 與向量檢索', q: 'topic:rag stars:>1000 is:public', sort: 'stars', perPage: 30, hintSubject: 'AI / LLM / ML' },
  { label: '深度學習與機器學習框架', q: 'topic:deep-learning stars:>10000 is:public', sort: 'stars', perPage: 35, hintSubject: 'AI / LLM / ML' },
  { label: '多模態與影像語音 AI', q: 'topic:computer-vision stars:>5000 is:public', sort: 'stars', perPage: 25, hintSubject: 'AI / LLM / ML' },

  // 3. Software Development / Full-stack / Frontend / Backend / Mobile / CLI
  { label: 'React / Next.js 前端生態', q: 'topic:react stars:>20000 is:public', sort: 'stars', perPage: 35, hintSubject: '軟件開發 / 全端' },
  { label: 'Vue / Svelte / UI 元件庫', q: 'topic:vue stars:>15000 is:public', sort: 'stars', perPage: 25, hintSubject: '軟件開發 / 全端' },
  { label: '後端 API 與 Web 框架', q: 'topic:web-framework stars:>6000 is:public', sort: 'stars', perPage: 30, hintSubject: '軟件開發 / 全端' },
  { label: '移動端與跨平台開發', q: 'topic:flutter stars:>6000 is:public', sort: 'stars', perPage: 25, hintSubject: '軟件開發 / 全端' },
  { label: '開發者 CLI 與終端工具', q: 'topic:cli stars:>12000 is:public', sort: 'stars', perPage: 30, hintSubject: '軟件開發 / 全端' },

  // 4. Cloud / DevOps / Databases / Infrastructure
  { label: 'Kubernetes 與雲原生基礎設施', q: 'topic:kubernetes stars:>8000 is:public', sort: 'stars', perPage: 35, hintSubject: '雲端 / DevOps / 基礎設施' },
  { label: 'Docker 與容器工具', q: 'topic:docker stars:>10000 is:public', sort: 'stars', perPage: 30, hintSubject: '雲端 / DevOps / 基礎設施' },
  { label: '數據庫與分散式存儲引擎', q: 'topic:database stars:>8000 is:public', sort: 'stars', perPage: 35, hintSubject: '雲端 / DevOps / 基礎設施' },
  { label: '觀測監控與網路基礎設施', q: 'topic:monitoring stars:>4000 is:public', sort: 'stars', perPage: 25, hintSubject: '雲端 / DevOps / 基礎設施' },

  // 5. Cybersecurity / Systems / OS / Compilers / Hardware
  { label: '網絡安全與攻防工具', q: 'topic:security stars:>5000 is:public', sort: 'stars', perPage: 35, hintSubject: '網絡安全 / 系統底層' },
  { label: '滲透測試與漏洞掃描', q: 'topic:cybersecurity stars:>1500 is:public', sort: 'stars', perPage: 30, hintSubject: '網絡安全 / 系統底層' },
  { label: '作業系統與系統編譯器', q: 'topic:compiler stars:>4000 is:public', sort: 'stars', perPage: 30, hintSubject: '網絡安全 / 系統底層' },
  { label: '嵌入式、物聯網與機器人', q: 'topic:iot stars:>2500 is:public', sort: 'stars', perPage: 25, hintSubject: '網絡安全 / 系統底層' },

  // 6. Scientific Research / Data Analysis / Bio & Medical
  { label: '生物資訊與基因組研究', q: 'topic:bioinformatics stars:>300 is:public', sort: 'stars', perPage: 35, hintSubject: '科學研究 / 數據分析' },
  { label: '醫療健康與生醫工具', q: 'topic:healthcare stars:>400 is:public', sort: 'stars', perPage: 25, hintSubject: '科學研究 / 數據分析' },
  { label: '科學計算與數理科研', q: 'topic:scientific-computing stars:>1000 is:public', sort: 'stars', perPage: 30, hintSubject: '科學研究 / 數據分析' },
  { label: '數據科學與視覺化分析', q: 'topic:data-visualization stars:>5000 is:public', sort: 'stars', perPage: 30, hintSubject: '科學研究 / 數據分析' },

  // 7. Design / Productivity / Business Apps / Automation
  { label: '自託管生產力與知識管理', q: 'topic:self-hosted stars:>10000 is:public', sort: 'stars', perPage: 35, hintSubject: '設計 / 生產力 / 商業應用' },
  { label: '低代碼與工作流自動化', q: 'topic:low-code stars:>3000 is:public', sort: 'stars', perPage: 30, hintSubject: '設計 / 生產力 / 商業應用' },
  { label: '商業 ERP / CRM / CMS 應用', q: 'topic:cms stars:>5000 is:public', sort: 'stars', perPage: 25, hintSubject: '設計 / 生產力 / 商業應用' },
  { label: '設計系統與繪圖創作', q: 'topic:design-system stars:>4000 is:public', sort: 'stars', perPage: 25, hintSubject: '設計 / 生產力 / 商業應用' },

  // 8. Games / 3D / Multimedia & Web3 & Education
  { label: '遊戲引擎與 3D 圖形', q: 'topic:game-engine stars:>4000 is:public', sort: 'stars', perPage: 25, hintSubject: '遊戲 / 圖形與多媒體' },
  { label: '音視頻與媒體處理', q: 'topic:video stars:>6000 is:public', sort: 'stars', perPage: 25, hintSubject: '遊戲 / 圖形與多媒體' },
  { label: '區塊鏈與 Web3 協議', q: 'topic:blockchain stars:>4000 is:public', sort: 'stars', perPage: 30, hintSubject: '區塊鏈 / Web3' },
  { label: '教育與 Awesome 精選目錄', q: 'topic:awesome stars:>20000 is:public', sort: 'stars', perPage: 25, hintSubject: '教育 / 精選資源' },

  // 9. Major Tech Companies & AI Labs Official Organizations (space-separated orgs = OR in GitHub Search)
  { label: 'Google / DeepMind 官方開源', q: 'org:google org:google-deepmind org:google-research org:tensorflow org:flutter stars:>5000 is:public', sort: 'stars', perPage: 40, hintSubject: '' },
  { label: 'Meta / PyTorch 官方開源', q: 'org:facebook org:facebookresearch org:meta-llama org:pytorch stars:>5000 is:public', sort: 'stars', perPage: 35, hintSubject: '' },
  { label: 'Microsoft / GitHub 官方開源', q: 'org:microsoft org:github org:dotnet stars:>8000 is:public', sort: 'stars', perPage: 35, hintSubject: '' },
  { label: 'OpenAI / Anthropic / DeepSeek / Mistral / xAI', q: 'org:openai org:anthropics org:modelcontextprotocol org:deepseek-ai org:mistralai org:xai-org stars:>800 is:public', sort: 'stars', perPage: 50, hintSubject: 'AI / LLM / ML' },
  { label: 'NVIDIA / Apple / AWS 官方開源', q: 'org:NVIDIA org:apple org:ml-explore org:aws org:awslabs stars:>3000 is:public', sort: 'stars', perPage: 40, hintSubject: '' },
  { label: 'HuggingFace / Alibaba Qwen / ByteDance / Tencent', q: 'org:huggingface org:QwenLM org:alibaba org:bytedance org:Tencent stars:>4000 is:public', sort: 'stars', perPage: 45, hintSubject: '' },
  { label: 'Vercel / Cloudflare / Supabase / HashiCorp / Apache', q: 'org:vercel org:cloudflare org:supabase org:hashicorp org:apache stars:>5000 is:public', sort: 'stars', perPage: 45, hintSubject: '' },
  { label: '資安與科研機構官方開源', q: 'org:projectdiscovery org:owasp org:broadinstitute org:nextflow-io org:scverse org:rdkit org:aquasecurity stars:>400 is:public', sort: 'stars', perPage: 35, hintSubject: '' },
];

export function buildTrendingQueries(now = new Date()) {
  const daysAgo30 = new Date(now.getTime() - 30 * 86400 * 1000).toISOString().slice(0, 10);
  const daysAgo7 = new Date(now.getTime() - 7 * 86400 * 1000).toISOString().slice(0, 10);
  return [
    { label: '近 30 日爆發新項目', q: `created:>=${daysAgo30} stars:>400 is:public`, sort: 'stars', perPage: 35, hintSubject: '' },
    { label: '近 7 日最活躍熱門開源', q: `pushed:>=${daysAgo7} stars:>15000 is:public`, sort: 'updated', perPage: 40, hintSubject: '' },
  ];
}
