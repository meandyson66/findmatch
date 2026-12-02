export const FEATURE_KEY = 'findmatch-admin-features-v1'

export const FEATURE_GROUPS = [
  { label: '首页与广场', items: [
    { id: 'promos', label: '首页焦点展示' },
    { id: 'recommendations', label: '首页精选推荐' },
    { id: 'feed', label: '交流广场' },
    { id: 'feedPublish', label: '广场发布', parent: 'feed' },
  ] },
  { label: '会员服务', items: [
    { id: 'vip', label: '会员嘉宾与搜索' },
    { id: 'recharge', label: '会员充值入口' },
  ] },
  { label: '红娘服务', items: [
    { id: 'matchmaker', label: '红娘服务入口' },
    { id: 'matchmakerVoice', label: '红娘一对一语音', parent: 'matchmaker' },
    { id: 'matchmakerVideo', label: '红娘一对一视频', parent: 'matchmaker' },
    { id: 'live', label: '红娘直播入口', parent: 'matchmaker' },
    { id: 'liveChat', label: '直播文字聊天', parent: 'live' },
    { id: 'liveVideo', label: '直播视频连麦', parent: 'live' },
  ] },
  { label: '消息与个人中心', items: [
    { id: 'messages', label: '消息与私信' },
    { id: 'icebreakers', label: '聊天开场助手', parent: 'messages' },
    { id: 'profileViews', label: '谁看过我' },
    { id: 'moments', label: '个人动态' },
    { id: 'feedback', label: '帮助与反馈' },
  ] },
]

export const FEATURES = FEATURE_GROUPS.flatMap((group) => group.items)

export function normalizeFeatures(value) {
  return Object.fromEntries(FEATURES.map(({ id }) => [id, value?.[id] !== false]))
}

export function loadLocalData(key, fallback) {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : JSON.parse(value) ?? fallback
  } catch {
    return fallback
  }
}

export function loadFeatures() {
  return normalizeFeatures(loadLocalData(FEATURE_KEY, {}))
}
