import type { ProfileData } from '@/core/types'

/**
 * 个人资料与 RPG 角色面板静态配置
 * 后续修改简介、属性条、签名、头像或社交链接仅需编辑本文件
 */
export const PROFILE_DATA: ProfileData = {
  nickname: 'Klrta',
  level: 24,
  title: '电信装维术士 / 赛博折腾家',
  avatarUrl: '',
  avatarFallback: '🧙‍♂️',
  stats: [
    { label: 'HP / 装维现场', value: 92, color: 'cyan' },
    { label: 'MP / AI 折腾', value: 88, color: 'pink' },
    { label: 'INT / 像素审美', value: 80, color: 'green' },
  ],
  bioParagraphs: [
    '白天背着光功率计跑装维现场，与光交箱和熔接机斗智斗勇。',
    '业余用 AI 折腾小工具，在 CS2 里 rush B，偶尔把灵感做成像素游戏和视频剪辑。',
    '这台 PC-98 桌面就是最新战利品，欢迎各路旅人留下足迹。',
  ],
  statusSignature: '状态：工单清零中，CS2 随时开黑，欢迎去 BBS 找我...',
  socialLinks: [
    {
      id: 'github',
      label: 'GitHub',
      icon: '⌘',
      url: 'https://github.com/你的用户名',
    },
  ],
  easterEgg: {
    title: '关于 RETRO_OS // 彩蛋',
    systemName: 'RETRO_OS Personal Space',
    version: 'PC-98 Build 1996.08',
    lines: [
      '检测到隐藏指令：[HELP -> SECRET_PANEL]',
      'CPU：NEC V30 / 脑洞超频模式（640KB 内存已足够写下热爱）',
      '感谢你翻到这里！祝你在这片像素星空里玩得开心。',
    ],
    confirmText: '收下彩蛋 [OK]',
  },
}
