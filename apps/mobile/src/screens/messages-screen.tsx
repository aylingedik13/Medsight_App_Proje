import {
  DM_POLL_MS,
  dmContainsLink,
  radius,
  spacing,
  touchTarget,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { keepDraft, latestDraft } from '@/vault/drafts';

type Peer = {
  id: string;
  username: string;
  displayName: string;
  deleted: boolean;
  branch: string;
  classYear: number | null;
};

type ThreadRow = {
  id: string;
  peer: Peer;
  preview: string;
  unread: number;
  muted: boolean;
  pending: boolean;
  updatedAt: number;
};

type RequestRow = {
  id: string;
  hidden: boolean;
  peer: Peer;
  preview: string;
};

type ChatMessage = {
  id: string;
  mine: boolean;
  text: string;
  replyPreview: string | null;
  createdAt: number;
  read: boolean;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('tr') ?? '')
    .join('');
}

export function MessagesScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const pane = useAppStore((state) => state.messagePane);
  const threadId = useAppStore((state) => state.messageThreadId);
  const openMessages = useAppStore((state) => state.openMessages);
  const setRoute = useAppStore((state) => state.setRoute);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [requestCount, setRequestCount] = useState(0);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [restricted, setRestricted] = useState<Peer[]>([]);
  const [blocked, setBlocked] = useState<Peer[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peer, setPeer] = useState<Peer | null>(null);
  const [typing, setTyping] = useState(false);
  const [muted, setMuted] = useState(false);
  const [threadStatus, setThreadStatus] = useState<'request' | 'open'>('open');
  const [draft, setDraft] = useState('');
  const [username, setUsername] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const loadAccess = useCallback(async () => {
    try {
      const response = await apiFetch('/dm/access');
      if (!response.ok) {
        setStatus('error');
        return false;
      }
      const body: unknown = await response.json();
      if (body && typeof body === 'object' && 'allowed' in body) {
        const next = body.allowed === true;
        setAllowed(next);
        return next;
      }
      setStatus('error');
      return false;
    } catch {
      setStatus(connection === 'offline' ? 'offline' : 'error');
      return false;
    }
  }, [connection]);

  const loadInbox = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    setStatus('loading');
    try {
      const ok = await loadAccess();
      if (!ok) {
        return;
      }
      const response = await apiFetch(`/dm/inbox${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`);
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || !('threads' in body) || !Array.isArray(body.threads)) {
        setStatus('error');
        return;
      }
      setThreads(body.threads as ThreadRow[]);
      setRequestCount('requestCount' in body && typeof body.requestCount === 'number' ? body.requestCount : 0);
      setStatus(body.threads.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, [connection, loadAccess, query]);

  const loadRequests = useCallback(async () => {
    setStatus('loading');
    try {
      const response = await apiFetch('/dm/requests');
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object') {
        setStatus('error');
        return;
      }
      setRequests('requests' in body && Array.isArray(body.requests) ? (body.requests as RequestRow[]) : []);
      setRestricted('restricted' in body && Array.isArray(body.restricted) ? (body.restricted as Peer[]) : []);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  const loadBlocked = useCallback(async () => {
    setStatus('loading');
    try {
      const response = await apiFetch('/dm/blocks');
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object') {
        setStatus('error');
        return;
      }
      setBlocked('blocked' in body && Array.isArray(body.blocked) ? (body.blocked as Peer[]) : []);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  async function noticeFrom(response: Response): Promise<string> {
    try {
      const body: unknown = await response.json();
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' && body.error.trim()) {
        return body.error;
      }
    } catch {
      return t('dmFailed');
    }
    return t('dmFailed');
  }

  const loadThread = useCallback(async () => {
    if (!threadId) return;
    try {
      const response = await apiFetch(`/dm/threads/${threadId}`);
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || !('messages' in body) || !Array.isArray(body.messages)) {
        setStatus('error');
        return;
      }
      setMessages(body.messages as ChatMessage[]);
      if ('peer' in body) setPeer(body.peer as Peer);
      setTyping('typing' in body && body.typing === true);
      setMuted('muted' in body && body.muted === true);
      setThreadStatus('status' in body && body.status === 'request' ? 'request' : 'open');
      setStatus('ready');
      await apiFetch(`/dm/threads/${threadId}/read`, { method: 'POST' });
    } catch {
      setStatus('error');
    }
  }, [threadId]);

  useEffect(() => {
    void loadAccess();
  }, [loadAccess]);

  useEffect(() => {
    if (allowed !== true) return;
    if (pane === 'list') void loadInbox();
    if (pane === 'requests' || pane === 'restricted') void loadRequests();
    if (pane === 'blocked') void loadBlocked();
    if (pane === 'thread') void loadThread();
    if (pane === 'compose') {
      void latestDraft('message').then((value) => {
        if (value) setDraft(value);
      });
      setStatus('ready');
    }
  }, [allowed, loadBlocked, loadInbox, loadRequests, loadThread, pane]);

  useEffect(() => {
    if (pane !== 'thread' || !threadId) return;
    const timer = setInterval(() => {
      void loadThread();
    }, DM_POLL_MS);
    return () => clearInterval(timer);
  }, [loadThread, pane, threadId]);

  const title = useMemo(() => {
    if (pane === 'requests') return t('dmRequests');
    if (pane === 'restricted') return t('dmRestricted');
    if (pane === 'blocked') return t('dmBlocked');
    if (pane === 'thread') return peer?.deleted ? t('dmDeletedAccount') : (peer?.displayName ?? t('messages'));
    if (pane === 'compose') return t('dmCompose');
    return t('messages');
  }, [pane, peer, t]);

  async function sendCompose() {
    setNotice(null);
    try {
      const response = await apiFetch('/dm/open', {
        method: 'POST',
        body: JSON.stringify({ schema_version: 1, username: username.trim(), text: draft.trim() }),
      });
      const body: unknown = await response.json();
      if (!response.ok || !body || typeof body !== 'object' || !('threadId' in body)) {
        await keepDraft('message', draft);
        setNotice(
          body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' && body.error.trim()
            ? body.error
            : t('dmFailed'),
        );
        return;
      }
      setDraft('');
      openMessages('thread', String(body.threadId));
    } catch {
      await keepDraft('message', draft);
      setNotice(t('dmFailed'));
    }
  }

  async function sendThread() {
    if (!threadId) return;
    setNotice(null);
    try {
      await apiFetch(`/dm/threads/${threadId}/typing`, { method: 'POST' });
      const response = await apiFetch(`/dm/threads/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          text: draft.trim(),
          ...(replyTo ? { replyToId: replyTo.id } : {}),
        }),
      });
      if (!response.ok) {
        await keepDraft('message', draft);
        setNotice(await noticeFrom(response));
        return;
      }
      setDraft('');
      setReplyTo(null);
      await loadThread();
    } catch {
      await keepDraft('message', draft);
      setNotice(t('dmFailed'));
    }
  }

  function goBack() {
    if (pane === 'list') setRoute('home');
    else openMessages('list');
  }

  if (allowed === null) {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <Header tokens={tokens} title={t('messages')} onBack={() => setRoute('home')} />
        <ScreenState
          tokens={tokens}
          status={status === 'error' || status === 'offline' ? status : 'loading'}
          onRetry={() => void loadAccess()}
        />
      </View>
    );
  }

  if (!allowed) {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <Header tokens={tokens} title={t('messages')} onBack={() => setRoute('home')} />
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <AppText tokens={tokens}>{t('dmAdultOnly')}</AppText>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('educationWarning')}
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <Header
        tokens={tokens}
        title={title}
        onBack={goBack}
        right={
          pane === 'list' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dmCompose')}
              onPress={() => openMessages('compose')}
              style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}
            >
              <Glyph name="notes" tokens={tokens} />
            </Pressable>
          ) : pane === 'thread' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dmMore')}
              onPress={() => setMenuOpen((value) => !value)}
              style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}
            >
              <AppText tokens={tokens}>⋮</AppText>
            </Pressable>
          ) : null
        }
      />
      {status === 'loading' || status === 'error' || status === 'offline' ? (
        <ScreenState
          tokens={tokens}
          status={status}
          onRetry={() =>
            void (pane === 'thread'
              ? loadThread()
              : pane === 'blocked'
                ? loadBlocked()
                : pane === 'requests' || pane === 'restricted'
                  ? loadRequests()
                  : loadInbox())
          }
        />
      ) : pane === 'list' ? (
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing.md }}>
            <Glyph name="search" tokens={tokens} />
            <TextInput
              accessibilityLabel={t('dmSearch')}
              value={query}
              onChangeText={setQuery}
              placeholder={t('dmSearch')}
              placeholderTextColor={tokens.muted}
              style={[inputStyle(tokens), { flex: 1, marginHorizontal: spacing.sm }]}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dmRequests')}
            onPress={() => openMessages('requests')}
            style={rowStyle(tokens)}
          >
            <AppText tokens={tokens} weight="semibold" style={{ flex: 1 }}>
              {t('dmRequests')}
            </AppText>
            {requestCount > 0 ? (
              <View
                style={{
                  minWidth: 24,
                  minHeight: 24,
                  borderRadius: 12,
                  backgroundColor: tokens.accentFill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: spacing.xs,
                }}
              >
                <AppText tokens={tokens} size="sm" tone="fill">
                  {String(requestCount)}
                </AppText>
              </View>
            ) : null}
            <AppText tokens={tokens} tone="muted">
              ›
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dmBlocked')}
            onPress={() => openMessages('blocked')}
            style={rowStyle(tokens)}
          >
            <AppText tokens={tokens} weight="semibold" style={{ flex: 1 }}>
              {t('dmBlocked')}
            </AppText>
            <AppText tokens={tokens} tone="muted">
              ›
            </AppText>
          </Pressable>
          {status === 'empty' ? (
            <View style={{ padding: spacing.lg, gap: spacing.md }}>
              <AppText tokens={tokens}>{t('dmEmpty')}</AppText>
              <AppButton tokens={tokens} label={t('dmCompose')} onPress={() => openMessages('compose')} />
            </View>
          ) : (
            <FlatList
              data={threads}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.peer.displayName}
                  onPress={() => openMessages('thread', item.id)}
                  style={rowStyle(tokens)}
                >
                  <View style={avatarStyle(tokens)}>
                    <AppText tokens={tokens} size="sm" weight="semibold">
                      {initials(item.peer.displayName || item.peer.username)}
                    </AppText>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText tokens={tokens} weight="semibold" numberOfLines={1}>
                      {item.peer.deleted ? t('dmDeletedAccount') : item.peer.displayName}
                    </AppText>
                    <AppText tokens={tokens} size="sm" tone="muted" numberOfLines={1}>
                      {item.pending ? t('dmPending') : item.preview}
                    </AppText>
                  </View>
                  {item.unread > 0 ? (
                    <View
                      style={{
                        minWidth: 24,
                        minHeight: 24,
                        borderRadius: 12,
                        backgroundColor: tokens.accentFill,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: spacing.xs,
                      }}
                    >
                      <AppText tokens={tokens} size="sm" tone="fill">
                        {String(item.unread)}
                      </AppText>
                    </View>
                  ) : null}
                </Pressable>
              )}
            />
          )}
          <AppText tokens={tokens} size="sm" tone="muted" style={{ textAlign: 'center', padding: spacing.md }}>
            {t('educationWarning')}
          </AppText>
        </View>
      ) : pane === 'requests' ? (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
          <AppText tokens={tokens} tone="muted">
            {t('dmRequestsHint')}
          </AppText>
          {requests.length === 0 ? <AppText tokens={tokens}>{t('dmEmptyRequests')}</AppText> : null}
          {requests.map((item) => (
            <View key={item.id} style={cardStyle(tokens)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View style={avatarStyle(tokens)}>
                  <AppText tokens={tokens} size="sm" weight="semibold">
                    {item.hidden ? '?' : initials(item.peer.displayName || item.peer.username)}
                  </AppText>
                </View>
                <AppText tokens={tokens} weight="semibold" style={{ flex: 1 }}>
                  {item.hidden ? t('dmHiddenRequest') : item.peer.displayName}
                </AppText>
              </View>
              <AppText tokens={tokens} size="sm" tone="muted">
                {item.hidden ? t('dmHiddenMeta') : `@${item.peer.username}`}
              </AppText>
              <AppText tokens={tokens}>{item.hidden ? t('dmHiddenBody') : item.preview}</AppText>
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                {item.hidden ? null : (
                  <AppButton
                    tokens={tokens}
                    label={t('dmAccept')}
                    onPress={() => {
                      void apiFetch(`/dm/threads/${item.id}/accept`, { method: 'POST' }).then(() =>
                        openMessages('thread', item.id),
                      );
                    }}
                  />
                )}
                <AppButton
                  tokens={tokens}
                  variant="secondary"
                  label={t('dmDelete')}
                  onPress={() => {
                    if (typeof globalThis.confirm === 'function' && !globalThis.confirm(t('dmConfirmRequestDelete'))) return;
                    void apiFetch(`/dm/threads/${item.id}/request`, { method: 'DELETE' }).then(() => loadRequests());
                  }}
                />
                {item.hidden ? (
                  <AppButton
                    tokens={tokens}
                    variant="secondary"
                    label={t('dmBlock')}
                    onPress={() => {
                      void apiFetch('/dm/block', {
                        method: 'POST',
                        body: JSON.stringify({ schema_version: 1, userId: item.peer.id }),
                      }).then(() => loadRequests());
                    }}
                  />
                ) : null}
              </View>
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => openMessages('restricted')} style={rowStyle(tokens)}>
            <AppText tokens={tokens} weight="semibold">
              {t('dmRestricted')}
            </AppText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => openMessages('blocked')} style={rowStyle(tokens)}>
            <AppText tokens={tokens} weight="semibold">
              {t('dmBlocked')}
            </AppText>
          </Pressable>
          <AppText tokens={tokens} size="sm" tone="muted" style={{ textAlign: 'center' }}>
            {t('educationWarning')}
          </AppText>
        </ScrollView>
      ) : pane === 'restricted' ? (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}>
          {restricted.length === 0 ? <AppText tokens={tokens}>{t('dmEmptyRequests')}</AppText> : null}
          {restricted.map((item) => (
            <View key={item.id} style={rowStyle(tokens)}>
              <View style={avatarStyle(tokens)}>
                <AppText tokens={tokens} size="sm" weight="semibold">
                  {initials(item.displayName || item.username)}
                </AppText>
              </View>
              <AppText tokens={tokens}>{item.displayName}</AppText>
            </View>
          ))}
        </ScrollView>
      ) : pane === 'blocked' ? (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}>
          {blocked.length === 0 ? <AppText tokens={tokens}>{t('dmEmptyBlocked')}</AppText> : null}
          {blocked.map((item) => (
            <View key={item.id} style={rowStyle(tokens)}>
              <View style={avatarStyle(tokens)}>
                <AppText tokens={tokens} size="sm" weight="semibold">
                  {initials(item.displayName || item.username)}
                </AppText>
              </View>
              <AppText tokens={tokens} style={{ flex: 1 }}>
                {item.displayName}
              </AppText>
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('dmUnblock')}
                onPress={() => {
                  if (typeof globalThis.confirm === 'function' && !globalThis.confirm(t('dmConfirmUnblock'))) return;
                  void apiFetch('/dm/unblock', {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, userId: item.id }),
                  }).then(() => loadBlocked());
                }}
              />
            </View>
          ))}
        </ScrollView>
      ) : pane === 'compose' ? (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
          <AppText tokens={tokens} tone="muted">
            {t('dmNewChatHint')}
          </AppText>
          <TextInput
            accessibilityLabel={t('dmUsername')}
            value={username}
            onChangeText={setUsername}
            placeholder={t('dmUsername')}
            placeholderTextColor={tokens.muted}
            autoCapitalize="none"
            style={inputStyle(tokens)}
          />
          <TextInput
            accessibilityLabel={t('dmSend')}
            value={draft}
            onChangeText={setDraft}
            placeholder={t('dmSend')}
            placeholderTextColor={tokens.muted}
            multiline
            style={[inputStyle(tokens), { minHeight: 96 }]}
          />
          <AppText tokens={tokens} size="sm">
            {t('dmSafetyTip')}
          </AppText>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('dmMediaOff')}
          </AppText>
          {notice ? <AppText tokens={tokens}>{notice}</AppText> : null}
          <AppButton tokens={tokens} label={t('dmSend')} onPress={() => void sendCompose()} />
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <AppText tokens={tokens} size="sm" style={{ padding: spacing.md }}>
            {t('dmEducationChat')}
          </AppText>
          <AppText tokens={tokens} size="sm" tone="muted" style={{ paddingHorizontal: spacing.md }}>
            {t('dmSafetyTip')}
          </AppText>
          {typing ? (
            <AppText tokens={tokens} size="sm" tone="muted" style={{ paddingHorizontal: spacing.md }}>
              {t('dmTyping')}
            </AppText>
          ) : null}
          {threadStatus === 'request' ? (
            <AppText tokens={tokens} size="sm" style={{ paddingHorizontal: spacing.md }}>
              {t('dmPending')}
            </AppText>
          ) : null}
          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
            renderItem={({ item }) => (
              <Pressable
                onLongPress={() => setReplyTo(item)}
                style={{
                  alignSelf: item.mine ? 'flex-end' : 'flex-start',
                  maxWidth: '80%',
                  backgroundColor: item.mine ? tokens.accentFill : tokens.surface,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                  gap: spacing.xs,
                }}
              >
                {item.replyPreview ? (
                  <AppText tokens={tokens} size="sm" tone={item.mine ? 'fill' : 'muted'}>
                    {item.replyPreview}
                  </AppText>
                ) : null}
                <AppText tokens={tokens} tone={item.mine ? 'fill' : 'text'}>
                  {item.text}
                </AppText>
                {dmContainsLink(item.text) ? (
                  <AppText tokens={tokens} size="sm" tone={item.mine ? 'fill' : 'muted'}>
                    {t('dmLinkWarning')}
                  </AppText>
                ) : null}
                {item.read ? (
                  <AppText tokens={tokens} size="sm" tone="fill">
                    {t('dmRead')}
                  </AppText>
                ) : null}
                <AppButton tokens={tokens} variant="ghost" label={t('dmReply')} onPress={() => setReplyTo(item)} />
                <AppButton
                  tokens={tokens}
                  variant="ghost"
                  label={t('dmDelete')}
                  onPress={() => {
                    if (typeof globalThis.confirm === 'function' && !globalThis.confirm(t('dmConfirmDelete'))) return;
                    void apiFetch(`/dm/messages/${item.id}`, { method: 'DELETE' }).then(() => loadThread());
                  }}
                />
              </Pressable>
            )}
          />
          {replyTo ? (
            <AppText tokens={tokens} size="sm" style={{ paddingHorizontal: spacing.md }}>
              {t('dmReply')}: {replyTo.text}
            </AppText>
          ) : null}
          {menuOpen ? (
            <View style={{ padding: spacing.md, gap: spacing.sm }}>
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={muted ? t('dmUnmute') : t('dmMute')}
                onPress={() => {
                  if (!threadId) return;
                  void apiFetch(`/dm/threads/${threadId}/mute`, {
                    method: 'POST',
                    body: JSON.stringify({ muted: !muted }),
                  }).then(() => loadThread());
                }}
              />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('dmRestrict')}
                onPress={() => {
                  if (!peer) return;
                  void apiFetch('/dm/restrict', {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, userId: peer.id }),
                  }).then(() => openMessages('requests'));
                }}
              />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('dmBlock')}
                onPress={() => {
                  if (!peer) return;
                  if (typeof globalThis.confirm === 'function' && !globalThis.confirm(t('dmConfirmBlock'))) return;
                  void apiFetch('/dm/block', {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, userId: peer.id }),
                  }).then(() => openMessages('list'));
                }}
              />
              <AppButton tokens={tokens} variant="secondary" label={t('dmReport')} onPress={() => setReportOpen(true)} />
            </View>
          ) : null}
          {reportOpen && threadId ? (
            <View style={{ padding: spacing.md, gap: spacing.sm }}>
              {(
                [
                  ['harassment', 'dmReportHarassment'],
                  ['fraud', 'dmReportFraud'],
                  ['inappropriate_media', 'dmReportMedia'],
                  ['personal_info', 'dmReportPii'],
                  ['other', 'dmReportOther'],
                ] as const
              ).map(([reason, key]) => (
                <AppButton
                  key={reason}
                  tokens={tokens}
                  variant="secondary"
                  label={t(key)}
                  onPress={() => {
                    void apiFetch('/dm/report', {
                      method: 'POST',
                      body: JSON.stringify({ schema_version: 1, threadId, reason }),
                    }).then(() => setReportOpen(false));
                  }}
                />
              ))}
            </View>
          ) : null}
          {notice ? (
            <AppText tokens={tokens} style={{ paddingHorizontal: spacing.md }}>
              {notice}
            </AppText>
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.md, alignItems: 'flex-end' }}>
            <TextInput
              accessibilityLabel={t('dmSend')}
              value={draft}
              onChangeText={(value) => {
                setDraft(value);
                if (threadId) void apiFetch(`/dm/threads/${threadId}/typing`, { method: 'POST' });
              }}
              placeholder={t('dmSend')}
              placeholderTextColor={tokens.muted}
              style={[inputStyle(tokens), { flex: 1 }]}
            />
            <AppButton tokens={tokens} label={t('dmSend')} onPress={() => void sendThread()} />
          </View>
        </View>
      )}
    </View>
  );
}

function Header({
  tokens,
  title,
  onBack,
  right,
}: {
  tokens: ThemeTokens;
  title: string;
  onBack: () => void;
  right?: ReactNode;
}) {
  const { t } = useCopy();
  return (
    <View
      style={{
        minHeight: 56,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: tokens.bg,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={onBack}
        style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
      >
        <Glyph name="back" tokens={tokens} />
      </Pressable>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }}>
        {title}
      </AppText>
      <View style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
        {right ?? null}
      </View>
    </View>
  );
}

function inputStyle(tokens: ThemeTokens) {
  return {
    minHeight: touchTarget,
    margin: spacing.md,
    borderWidth: 1,
    borderColor: tokens.border,
    borderRadius: radius.pill,
    color: tokens.text,
    paddingHorizontal: spacing.md,
    backgroundColor: tokens.surface,
  };
}

function rowStyle(tokens: ThemeTokens) {
  return {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: tokens.border,
  };
}

function cardStyle(tokens: ThemeTokens) {
  return {
    backgroundColor: tokens.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  };
}

function avatarStyle(tokens: ThemeTokens) {
  return {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tokens.badgeBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
}
