import type { ProjectItem } from '@/core/types'

/**
 * 「我的项目」作品集静态配置
 * category 支持：'tool' | 'game' | 'web' | 'other'
 * demoUrl / repoUrl 留空时，对应操作按钮会自动置灰禁用
 */
export const PROJECTS_DATA: readonly ProjectItem[] = [
  {
    id: 'telecom-helper',
    name: '电信装维工作流助手',
    icon: '🛠️',
    category: 'tool',
    status: '已完成',
    summary: '光箱记录 + SOP 检查单 + 每日工单甘特图',
    description:
      '为一线装维日常量身打造的效率工具：光交箱端口占用一查即达、标准化作业 SOP 检查单防漏项、每日工单自动排成甘特图，把重复记录的时间还给下班。',
    techStack: ['Vue 3', 'TypeScript', 'Tailwind CSS', 'LocalStorage'],
    demoUrl: '',
    repoUrl: 'https://github.com/你的用户名/telecom-workflow-helper',
  },
  {
    id: 'retro-os-personal-space',
    name: 'Retro PC-98 个人桌面系统',
    icon: '🖥️',
    category: 'web',
    status: '已完成',
    summary: '本网站：微内核 + 插件化应用的赛博复古桌面主页',
    description:
      '你现在看到的这台“虚拟 PC-98”：基于 Vue 3 + Pinia + Supabase 的微内核窗口系统，支持多窗拖拽置顶、BIOS 开机自检、Web Audio 8-bit 合成音乐与霓虹贪吃蛇，静动分离零后端也可完整运行。',
    techStack: ['Vite', 'Vue 3', 'Pinia', 'Web Audio API', 'Supabase'],
    demoUrl: '',
    repoUrl: 'https://github.com/你的用户名/retro-os-personal-space',
  },
  {
    id: 'pixel-fangame-prototype',
    name: '像素风同人小游戏原型',
    icon: '🕹️',
    category: 'game',
    status: '开发中',
    summary: 'UNMAKING 中的复古像素小游戏实验原型（占位）',
    description:
      '一个仍在打磨中的像素风同人小游戏原型：复古 CRT 质感、8-bit 芯片音效与手绘像素关卡，预计先放出可玩的 Web 试玩版，敬请期待。',
    techStack: ['TypeScript', 'Canvas 2D', 'Web Audio API'],
    demoUrl: '',
    repoUrl: '',
  },
]
