'use client'

import { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import { FiSearch, FiX } from 'react-icons/fi'
import { AiOutlineRetweet, AiOutlineHeart, AiOutlineComment } from 'react-icons/ai'
import { BiTimeFive } from 'react-icons/bi'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '6992eae128421d62266386c9'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Tweet {
  tweet_id: string
  text: string
  author_name: string
  author_username: string
  author_avatar_url: string
  created_at: string
  retweet_count: number
  like_count: number
  reply_count: number
  quote_count: number
}

interface TweetDetail extends Tweet {
  source: string
  language: string
}

interface UserProfile {
  user_id: string
  name: string
  username: string
  bio: string
  profile_image_url: string
  followers_count: number
  following_count: number
  tweet_count: number
  verified: boolean
  created_at: string
}

interface AgentResponse {
  request_type: string
  query: string
  results: Tweet[]
  tweet_detail: TweetDetail | null
  user_profile: UserProfile | null
  total_results: number
  error_message: string | null
}

// ─── Sample Data ─────────────────────────────────────────────────────────────

const SAMPLE_TWEETS: Tweet[] = [
  {
    tweet_id: '1891234567890',
    text: 'The latest breakthroughs in artificial intelligence are reshaping how we think about creativity, productivity, and the future of work. Fascinating times ahead. #AI #FutureOfWork',
    author_name: 'Tech Insider',
    author_username: 'techinsider',
    author_avatar_url: '',
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    retweet_count: 342,
    like_count: 1287,
    reply_count: 89,
    quote_count: 45,
  },
  {
    tweet_id: '1891234567891',
    text: 'Just shipped a new open-source library for real-time data streaming. Check it out on GitHub! Built with TypeScript and optimized for edge computing.',
    author_name: 'Sarah Chen',
    author_username: 'sarahcodes',
    author_avatar_url: '',
    created_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    retweet_count: 128,
    like_count: 543,
    reply_count: 32,
    quote_count: 18,
  },
  {
    tweet_id: '1891234567892',
    text: 'Hot take: the best code is the code you never had to write. Automation and abstraction are underrated engineering skills.',
    author_name: 'Dev Philosophy',
    author_username: 'devphilosophy',
    author_avatar_url: '',
    created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    retweet_count: 891,
    like_count: 3420,
    reply_count: 256,
    quote_count: 112,
  },
  {
    tweet_id: '1891234567893',
    text: 'Thread on distributed systems: Why eventual consistency is not just a technical choice but a philosophical one. Let me explain with a real-world analogy...',
    author_name: 'Systems Weekly',
    author_username: 'systemsweekly',
    author_avatar_url: '',
    created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    retweet_count: 67,
    like_count: 298,
    reply_count: 41,
    quote_count: 9,
  },
  {
    tweet_id: '1891234567894',
    text: 'Reminder: take breaks, drink water, and step away from the screen. Your best ideas come when your mind is rested. #DevLife #WellBeing',
    author_name: 'Healthy Dev',
    author_username: 'healthydev',
    author_avatar_url: '',
    created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    retweet_count: 2100,
    like_count: 8900,
    reply_count: 320,
    quote_count: 190,
  },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCount(num: number | undefined | null): string {
  if (num == null || isNaN(num)) return '0'
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M'
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K'
  return String(num)
}

function formatRelativeTime(dateStr: string | undefined | null): string {
  if (!dateStr) return ''
  try {
    const date = new Date(dateStr)
    if (isNaN(date.getTime())) return ''
    return formatDistanceToNow(date, { addSuffix: true })
  } catch {
    return ''
  }
}

function getInitial(name: string | undefined | null): string {
  if (!name) return '?'
  return name.charAt(0).toUpperCase()
}

function parseAgentResponse(raw: unknown): AgentResponse | null {
  let parsed = raw
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed)
    } catch {
      return null
    }
  }
  if (!parsed || typeof parsed !== 'object') return null
  return parsed as AgentResponse
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

function SkeletonTweetCard() {
  return (
    <div className="border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 rounded-none flex-shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <div className="flex items-center gap-6 pt-2">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      </div>
    </div>
  )
}

function AvatarCircle({ name, url, size = 'sm' }: { name?: string | null; url?: string | null; size?: 'sm' | 'lg' }) {
  const dim = size === 'lg' ? 'h-16 w-16 text-xl' : 'h-10 w-10 text-sm'
  if (url) {
    return (
      <div className={cn('flex-shrink-0 overflow-hidden bg-muted border border-border', dim)}>
        <img src={url} alt={name ?? ''} className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
      </div>
    )
  }
  return (
    <div className={cn('flex-shrink-0 flex items-center justify-center bg-secondary text-secondary-foreground font-semibold border border-border', dim)}>
      {getInitial(name)}
    </div>
  )
}

function TweetCard({ tweet, onClickTweet, onClickUsername }: { tweet: Tweet; onClickTweet: (id: string) => void; onClickUsername: (username: string) => void }) {
  const [expanded, setExpanded] = useState(false)
  const textTruncated = (tweet?.text?.length ?? 0) > 200
  const displayText = expanded || !textTruncated ? (tweet?.text ?? '') : (tweet?.text ?? '').slice(0, 200) + '...'

  return (
    <div className="border border-border bg-card p-5 transition-colors duration-200 hover:border-foreground/30 cursor-pointer" onClick={() => onClickTweet(tweet?.tweet_id ?? '')}>
      <div className="flex items-start gap-3">
        <AvatarCircle name={tweet?.author_name} url={tweet?.author_avatar_url} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm text-card-foreground tracking-tight">{tweet?.author_name ?? 'Unknown'}</span>
            <button className="text-sm text-muted-foreground hover:underline hover:text-foreground transition-colors" onClick={(e) => { e.stopPropagation(); onClickUsername(tweet?.author_username ?? '') }}>
              @{tweet?.author_username ?? 'unknown'}
            </button>
            <span className="text-muted-foreground text-xs flex items-center gap-1">
              <BiTimeFive className="h-3 w-3" />
              {formatRelativeTime(tweet?.created_at)}
            </span>
          </div>
          <div className="mt-2 text-sm leading-relaxed text-card-foreground">
            {displayText}
            {textTruncated && !expanded && (
              <button className="text-muted-foreground hover:text-foreground ml-1 underline text-xs" onClick={(e) => { e.stopPropagation(); setExpanded(true) }}>
                read more
              </button>
            )}
          </div>
          <div className="flex items-center gap-5 mt-3 text-muted-foreground text-xs">
            <span className="flex items-center gap-1 hover:text-foreground transition-colors">
              <AiOutlineComment className="h-3.5 w-3.5" />
              {formatCount(tweet?.reply_count)}
            </span>
            <span className="flex items-center gap-1 hover:text-foreground transition-colors">
              <AiOutlineRetweet className="h-3.5 w-3.5" />
              {formatCount(tweet?.retweet_count)}
            </span>
            <span className="flex items-center gap-1 hover:text-foreground transition-colors">
              <AiOutlineHeart className="h-3.5 w-3.5" />
              {formatCount(tweet?.like_count)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function TweetDetailPanel({ detail, loading, onClose }: { detail: TweetDetail | null; loading: boolean; onClose: () => void }) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h2 className="font-serif font-bold text-lg tracking-tight">Tweet Detail</h2>
        <button onClick={onClose} className="p-1 hover:bg-secondary transition-colors">
          <FiX className="h-5 w-5" />
        </button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-5">
          {loading ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-none" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-20 w-full" />
              <div className="flex gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>
          ) : detail ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <AvatarCircle name={detail?.author_name} url={detail?.author_avatar_url} size="lg" />
                <div>
                  <div className="font-bold text-base tracking-tight">{detail?.author_name ?? 'Unknown'}</div>
                  <div className="text-sm text-muted-foreground">@{detail?.author_username ?? 'unknown'}</div>
                </div>
              </div>
              <div className="text-base leading-relaxed">
                {renderMarkdown(detail?.text ?? '')}
              </div>
              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <BiTimeFive className="h-3 w-3" />
                {formatRelativeTime(detail?.created_at)}
              </div>
              <div className="border-t border-b border-border py-4 grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <AiOutlineHeart className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm"><span className="font-bold">{formatCount(detail?.like_count)}</span> <span className="text-muted-foreground">Likes</span></span>
                </div>
                <div className="flex items-center gap-2">
                  <AiOutlineRetweet className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm"><span className="font-bold">{formatCount(detail?.retweet_count)}</span> <span className="text-muted-foreground">Retweets</span></span>
                </div>
                <div className="flex items-center gap-2">
                  <AiOutlineComment className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm"><span className="font-bold">{formatCount(detail?.reply_count)}</span> <span className="text-muted-foreground">Replies</span></span>
                </div>
                <div className="flex items-center gap-2">
                  <AiOutlineRetweet className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm"><span className="font-bold">{formatCount(detail?.quote_count)}</span> <span className="text-muted-foreground">Quotes</span></span>
                </div>
              </div>
              <div className="space-y-2">
                {detail?.tweet_id && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">ID</span>
                    <Badge variant="outline" className="text-xs font-mono">{detail.tweet_id}</Badge>
                  </div>
                )}
                {detail?.source && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Source</span>
                    <span className="text-xs">{detail.source}</span>
                  </div>
                )}
                {detail?.language && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Language</span>
                    <Badge variant="secondary" className="text-xs">{detail.language}</Badge>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-10">
              <p className="text-sm">No detail available.</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function UserProfilePanel({ profile, loading, onClose }: { profile: UserProfile | null; loading: boolean; onClose: () => void }) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h2 className="font-serif font-bold text-lg tracking-tight">User Profile</h2>
        <button onClick={onClose} className="p-1 hover:bg-secondary transition-colors">
          <FiX className="h-5 w-5" />
        </button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-5">
          {loading ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3">
                <Skeleton className="h-20 w-20 rounded-none" />
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-12 w-full" />
              <div className="flex justify-center gap-6">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-20" />
              </div>
            </div>
          ) : profile ? (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center gap-3">
                <AvatarCircle name={profile?.name} url={profile?.profile_image_url} size="lg" />
                <div>
                  <div className="font-bold text-lg tracking-tight flex items-center gap-1 justify-center">
                    {profile?.name ?? 'Unknown'}
                    {profile?.verified && (
                      <Badge variant="default" className="text-[10px] px-1.5 py-0">Verified</Badge>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">@{profile?.username ?? 'unknown'}</div>
                </div>
              </div>
              {profile?.bio && (
                <div className="text-sm leading-relaxed text-center border-t border-border pt-4">
                  {renderMarkdown(profile.bio)}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3 border-t border-b border-border py-4">
                <div className="text-center">
                  <div className="font-bold text-base">{formatCount(profile?.followers_count)}</div>
                  <div className="text-xs text-muted-foreground">Followers</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-base">{formatCount(profile?.following_count)}</div>
                  <div className="text-xs text-muted-foreground">Following</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-base">{formatCount(profile?.tweet_count)}</div>
                  <div className="text-xs text-muted-foreground">Tweets</div>
                </div>
              </div>
              <div className="space-y-2">
                {profile?.user_id && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">User ID</span>
                    <Badge variant="outline" className="text-xs font-mono">{profile.user_id}</Badge>
                  </div>
                )}
                {profile?.created_at && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Joined</span>
                    <span className="text-xs">{formatRelativeTime(profile.created_at)}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-10">
              <p className="text-sm">No profile available.</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function AgentInfoFooter({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <div className="border-t border-border bg-card px-4 py-3">
      <div className="max-w-[720px] mx-auto flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <div className={cn('h-2 w-2 rounded-full', activeAgentId ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40')} />
          <span className="font-medium">Tweet Fetcher Agent</span>
          <span className="hidden sm:inline text-muted-foreground/60">Searches tweets, fetches details, retrieves profiles</span>
        </div>
        <Badge variant="outline" className="text-[10px] font-mono">{AGENT_ID.slice(0, 8)}...</Badge>
      </div>
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  // Search state
  const [query, setQuery] = useState('')
  const [maxResults, setMaxResults] = useState('10')
  const [searchedQuery, setSearchedQuery] = useState('')

  // Data state
  const [tweets, setTweets] = useState<Tweet[]>([])
  const [totalResults, setTotalResults] = useState(0)
  const [tweetDetail, setTweetDetail] = useState<TweetDetail | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)

  // Loading state
  const [searchLoading, setSearchLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)

  // Panel state
  const [panelOpen, setPanelOpen] = useState<'detail' | 'profile' | null>(null)

  // Error state
  const [error, setError] = useState<string | null>(null)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  // Search handler
  const handleSearch = useCallback(async () => {
    const trimmed = query.trim()
    if (!trimmed) return

    setSearchLoading(true)
    setError(null)
    setTweets([])
    setTotalResults(0)
    setSearchedQuery(trimmed)
    setPanelOpen(null)
    setActiveAgentId(AGENT_ID)

    try {
      const message = `Search for recent tweets matching: "${trimmed}". Return up to ${maxResults} results.`
      const result = await callAIAgent(message, AGENT_ID)

      if (result?.success) {
        const parsed = parseAgentResponse(result?.response?.result)
        if (parsed) {
          const resultTweets = Array.isArray(parsed?.results) ? parsed.results : []
          setTweets(resultTweets)
          setTotalResults(parsed?.total_results ?? resultTweets.length)
          if (parsed?.error_message) {
            setError(parsed.error_message)
          }
        } else {
          setError('Failed to parse the agent response. Please try again.')
        }
      } else {
        setError(result?.error ?? 'Search failed. Please try again.')
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setSearchLoading(false)
      setActiveAgentId(null)
    }
  }, [query, maxResults])

  // Tweet detail handler
  const handleTweetDetail = useCallback(async (tweetId: string) => {
    if (!tweetId) return

    setDetailLoading(true)
    setTweetDetail(null)
    setPanelOpen('detail')
    setActiveAgentId(AGENT_ID)

    try {
      const message = `Look up tweet details for tweet ID: ${tweetId}`
      const result = await callAIAgent(message, AGENT_ID)

      if (result?.success) {
        const parsed = parseAgentResponse(result?.response?.result)
        if (parsed?.tweet_detail) {
          setTweetDetail(parsed.tweet_detail)
        } else if (parsed?.error_message) {
          setTweetDetail(null)
        } else {
          // Try to use results[0] as fallback
          const fallback = Array.isArray(parsed?.results) ? parsed.results[0] : null
          if (fallback) {
            setTweetDetail({ ...fallback, source: '', language: '' } as TweetDetail)
          }
        }
      }
    } catch {
      // silent
    } finally {
      setDetailLoading(false)
      setActiveAgentId(null)
    }
  }, [])

  // User profile handler
  const handleUserProfile = useCallback(async (username: string) => {
    if (!username) return

    setProfileLoading(true)
    setUserProfile(null)
    setPanelOpen('profile')
    setActiveAgentId(AGENT_ID)

    try {
      const message = `Look up Twitter user profile for username: ${username}`
      const result = await callAIAgent(message, AGENT_ID)

      if (result?.success) {
        const parsed = parseAgentResponse(result?.response?.result)
        if (parsed?.user_profile) {
          setUserProfile(parsed.user_profile)
        }
      }
    } catch {
      // silent
    } finally {
      setProfileLoading(false)
      setActiveAgentId(null)
    }
  }, [])

  // Close panel
  const closePanel = useCallback(() => {
    setPanelOpen(null)
    setTweetDetail(null)
    setUserProfile(null)
  }, [])

  // Handle Enter key
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }, [handleSearch])

  // Sample data effect
  useEffect(() => {
    if (showSample) {
      setTweets(SAMPLE_TWEETS)
      setTotalResults(SAMPLE_TWEETS.length)
      setSearchedQuery('#AI')
      setError(null)
    } else {
      if (searchedQuery === '#AI' && !searchLoading) {
        setTweets([])
        setTotalResults(0)
        setSearchedQuery('')
      }
    }
  }, [showSample])

  // Determine displayed tweets
  const displayTweets = tweets

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-card border-b border-border">
        <div className="max-w-[960px] mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-serif font-bold text-2xl sm:text-3xl tracking-tight text-foreground leading-none">TweetStream</h1>
            <p className="text-xs text-muted-foreground mt-0.5 tracking-tight">Real-time tweet search and exploration</p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</label>
            <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {/* Search Section */}
        <div className="max-w-[720px] mx-auto px-4 pt-8 pb-4">
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by keyword, #hashtag, or @username"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-10 pr-8 h-11 bg-background border-border text-sm font-sans tracking-tight"
                />
                {query && (
                  <button className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors" onClick={() => setQuery('')}>
                    <FiX className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Select value={maxResults} onValueChange={setMaxResults}>
                <SelectTrigger className="w-[80px] h-11 bg-background border-border text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleSearch} disabled={searchLoading || !query.trim()} className="h-11 px-5 font-medium tracking-tight">
                {searchLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Searching
                  </span>
                ) : (
                  'Search Tweets'
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="max-w-[720px] mx-auto px-4 pb-8">
          {/* Error State */}
          {error && (
            <div className="border border-destructive/30 bg-destructive/5 p-4 mb-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-destructive">{error}</p>
                <Button variant="outline" size="sm" onClick={handleSearch} className="text-xs border-destructive/30 text-destructive hover:bg-destructive/10">
                  Retry
                </Button>
              </div>
            </div>
          )}

          {/* Results Counter */}
          {searchedQuery && !searchLoading && displayTweets.length > 0 && (
            <div className="mb-4 pb-3 border-b border-border">
              <p className="text-sm text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{displayTweets.length}</span> {totalResults > displayTweets.length ? `of ${totalResults} ` : ''}results for <span className="font-semibold text-foreground">&ldquo;{searchedQuery}&rdquo;</span>
              </p>
            </div>
          )}

          {/* Loading Skeletons */}
          {searchLoading && (
            <div className="space-y-0">
              <SkeletonTweetCard />
              <SkeletonTweetCard />
              <SkeletonTweetCard />
              <SkeletonTweetCard />
            </div>
          )}

          {/* Tweet Feed */}
          {!searchLoading && displayTweets.length > 0 && (
            <div className="space-y-0 divide-y divide-border border border-border">
              {displayTweets.map((tweet) => (
                <TweetCard
                  key={tweet?.tweet_id ?? Math.random().toString()}
                  tweet={tweet}
                  onClickTweet={handleTweetDetail}
                  onClickUsername={handleUserProfile}
                />
              ))}
            </div>
          )}

          {/* Empty State */}
          {!searchLoading && !error && displayTweets.length === 0 && (
            <div className="text-center py-16">
              <div className="inline-flex items-center justify-center h-16 w-16 border border-border bg-secondary mb-4">
                <FiSearch className="h-7 w-7 text-muted-foreground" />
              </div>
              <h3 className="font-serif font-bold text-lg tracking-tight mb-1">
                {searchedQuery ? 'No tweets found' : 'Discover what is happening'}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {searchedQuery
                  ? `No results for "${searchedQuery}". Try a different keyword, hashtag, or username.`
                  : 'Search by keyword, #hashtag, or @username to explore recent tweets from across the platform.'}
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Agent Info Footer */}
      <AgentInfoFooter activeAgentId={activeAgentId} />

      {/* Side Panel Overlay */}
      {panelOpen && (
        <div className="fixed inset-0 z-40 flex justify-end" onClick={closePanel}>
          {/* Backdrop */}
          <div className="absolute inset-0 bg-foreground/20 backdrop-blur-sm" />
          {/* Panel */}
          <div
            className="relative w-full sm:w-[440px] bg-card border-l border-border h-full overflow-hidden animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {panelOpen === 'detail' && (
              <TweetDetailPanel detail={tweetDetail} loading={detailLoading} onClose={closePanel} />
            )}
            {panelOpen === 'profile' && (
              <UserProfilePanel profile={userProfile} loading={profileLoading} onClose={closePanel} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
