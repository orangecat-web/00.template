import { computed, reactive, ref } from "vue";
import snapshot from "./github-snapshot.json" with { type: "json" };
import { mergeGithubProjects } from "../utils/githubProjects.js";
import githubConfig from "./github.json" with { type: "json" };
import webProjects from "./projects-web.json" with { type: "json" };
import graphicProjects from "./projects-graphic.json" with { type: "json" };
import productPhotoProjects from "./projects-product-photo.json" with { type: "json" };

// 新增作品只需放進對應分類的 JSON；「全部作品」由前端合併。
export const projectCategories = [
  { id: "all", label: "全部作品" },
  { id: "frontend", label: "前端開發" },
  { id: "product-photo", label: "商品攝影" },
  { id: "web", label: "網頁設計" },
  { id: "graphic", label: "平面設計" },
];

const projectGroups = [
  ["web", webProjects],
  ["graphic", graphicProjects],
  ["product-photo", productPhotoProjects],
];

// ═══ 本地作品是基底；GitHub 快照／API 更新合併到同一份清單 ═══
const baseProjects = projectGroups.flatMap(([categoryId, items]) =>
  items.map((project) => ({
    ...project,
    categoryIds: [categoryId],
    ...(project.externalUrl && !project.externalLabel
      ? { externalLabel: "查看上線網站" }
      : {}),
  })),
);
// managed 模式只顯示 API 的已發布清單，失敗時不回退舊 JSON。
export const portfolioPreview = typeof window !== 'undefined' && new URLSearchParams(window.location?.search || '').get('preview') === '1';
export const portfolioPreviewReady = ref(false);
export const managedPortfolio = import.meta.env?.VITE_PORTFOLIO_MODE === 'managed' || portfolioPreview;
export const projects = reactive(managedPortfolio ? [] : mergeGithubProjects(baseProjects, snapshot.repositories, githubConfig));
export function replacePublishedProjects(items) {
  projects.splice(0, projects.length, ...[...items].sort((a,b)=>(a.sortOrder ?? 0)-(b.sortOrder ?? 0)));
}
export function updateGithubProjects(repositories) {
  if (managedPortfolio) return;
  projects.splice(
    0,
    projects.length,
    ...mergeGithubProjects(baseProjects, repositories, githubConfig),
  );
}

export const featuredProjects = computed(() => projects
  .filter(project => project.featured)
  .sort((a,b)=>(a.featuredOrder ?? 0)-(b.featuredOrder ?? 0))
  .slice(0,3));

// ═══ 分類驗證、篩選與搜尋 ═══
export function resolveProjectCategory(id) {
  return projectCategories.some((category) => category.id === id) ? id : "all";
}

// 舊後台作品沒有發布時間，僅能以新增時預設的排序值估算先後。
function legacyOrder(project) {
  return /^work-[a-f0-9]{16}$/.test(project.id) ? (project.sortOrder ?? 0) : -1;
}

export function filterProjects(items, categoryId) {
  const matches = items.filter(project => categoryId === "all" || project.categoryIds?.includes(categoryId));
  return matches.sort((a, b) => {
    if (a.publishedAt || b.publishedAt) return (b.publishedAt ?? 0) - (a.publishedAt ?? 0);
    return legacyOrder(b) - legacyOrder(a);
  });
}

export function searchProjects(items, query) {
  const keyword = query.trim().toLocaleLowerCase();
  if (!keyword) return items;

  return items.filter((project) =>
    [
      project.id,
      project.title,
      project.summary,
      project.role,
      project.category,
      project.githubRepository,
      ...(project.techTags || []),
      ...(project.categoryIds || []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase()
      .includes(keyword),
  );
}

// ═══ 站內網址：保留分類、關鍵字與返回頁碼 ═══
export function workListUrl({ category = "all", page = 1, query = "" } = {}) {
  const params = new URLSearchParams();
  const keyword = query.trim();
  if (keyword) params.set("q", keyword);
  if (category !== "all") params.set("category", category);
  if (page > 1) params.set("page", page);
  return `/work.html${params.size ? `?${params}` : ""}`;
}

export function projectUrl(
  project,
  { category = "all", page = 1, query = "" } = {},
) {
  const params = new URLSearchParams({ id: project.id });
  const keyword = query.trim();
  if (keyword) params.set("q", keyword);
  if (category !== "all") params.set("category", category);
  if (page > 1) params.set("from", page);
  return `/project.html?${params}`;
}

export function projectDestination(project, context = {}) {
  return { href: projectUrl(project, context), label: "查看作品內容" };
}
