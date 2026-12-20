import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { BellRing, Volume2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard } from './LiquidGlass';
import { FONTS } from '../theme/theme';
import { AlarmSoundName, fetchAlarmSoundFromFirebase } from '../services/firebaseAdmin';
import { getExpoAudioSafe, getNotificationsSafe } from '../services/nativeModules';

interface ActiveAlarm {
  id: string;
  title: string;
  note: string;
  reminderId?: string;
}

function getSoundAsset(soundName: AlarmSoundName) {
  if (soundName === 'alarm_chime.wav') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('../../assets/sounds/alarm_chime.wav');
  }
  if (soundName === 'alarm_classic.wav') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('../../assets/sounds/alarm_classic.wav');
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../../assets/sounds/alarm_ring.wav');
}

export const AlarmRingingModal: React.FC = () => {
  const { theme, language, reminders, toggleReminder } = useApp();
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const dismissedIdsRef = useRef<Set<string>>(new Set());
  const playerRef = useRef<any>(null);

  const stopSoundAndVibrate = useCallback(() => {
    Vibration.cancel();
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.remove?.();
      } catch {}
      playerRef.current = null;
    }
  }, []);

  const startAlarm = useCallback(async (alarm: ActiveAlarm) => {
    if (dismissedIdsRef.current.has(alarm.id)) return;
    setActiveAlarm((prev) => (prev?.id === alarm.id ? prev : alarm));

    Vibration.vibrate([0, 500, 250, 500], true);
    if (!playerRef.current) {
      const AudioMod = getExpoAudioSafe();
      if (AudioMod) {
        try {
          const soundName = await fetchAlarmSoundFromFirebase().catch(
            () => 'alarm_ring.wav' as AlarmSoundName
          );
          await AudioMod.setAudioModeAsync({
            playsInSilentMode: true,
            allowsRecording: false,
          }).catch(() => {});
          const player = AudioMod.createAudioPlayer(getSoundAsset(soundName));
          player.loop = true;
          player.play();
          playerRef.current = player;
        } catch {}
      }
    }
  }, []);

  useEffect(() => {
    const Notifications = getNotificationsSafe();
    if (!Notifications) return;

    const sub1 = Notifications.addNotificationReceivedListener((notif) => {
      const data = notif.request.content.data as Record<string, any> | undefined;
      if (data?.isAlarm) {
        void startAlarm({
          id: notif.request.identifier || `notif_${Date.now()}`,
          title: String(data.title || notif.request.content.title || 'زەنگی بیرخەرەوە'),
          note: String(data.note || notif.request.content.body || ''),
        });
      }
    });

    const sub2 = Notifications.addNotificationResponseReceivedListener((resp) => {
      const data = resp.notification.request.content.data as Record<string, any> | undefined;
      const nid = resp.notification.request.identifier;
      if (data?.isAlarm) {
        if (nid) dismissedIdsRef.current.add(nid);
        stopSoundAndVibrate();
        setActiveAlarm(null);
        if (nid) {
          Notifications.dismissNotificationAsync(nid).catch(() => {});
        }
      }
    });

    return () => {
      sub1.remove();
      sub2.remove();
    };
  }, [startAlarm, stopSoundAndVibrate]);

  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      for (const r of reminders) {
        if (r.isDone || r.alertStyle !== 'alarm') continue;
        if (dismissedIdsRef.current.has(r.id)) continue;
        const t = new Date(r.triggerAt).getTime();
        if (!Number.isNaN(t) && t <= now && now - t < 10 * 60 * 1000) {
          void startAlarm({
            id: r.id,
            reminderId: r.id,
            title: r.title,
            note: [r.note, r.amount > 0 ? `${r.amount.toLocaleString('en-US')} IQD` : '']
              .filter(Boolean)
              .join(' • '),
          });
          break;
        }
      }
    };
    checkDue();
    const timer = setInterval(checkDue, 8000);
    return () => clearInterval(timer);
  }, [reminders, startAlarm]);

  useEffect(() => {
    return () => stopSoundAndVibrate();
  }, [stopSoundAndVibrate]);

  const handleDismiss = async () => {
    if (!activeAlarm) return;
    dismissedIdsRef.current.add(activeAlarm.id);
    if (activeAlarm.reminderId) {
      dismissedIdsRef.current.add(activeAlarm.reminderId);
      await toggleReminder(activeAlarm.reminderId).catch(() => {});
    }
    const Notifications = getNotificationsSafe();
    if (Notifications) {
      Notifications.dismissAllNotificationsAsync().catch(() => {});
    }
    stopSoundAndVibrate();
    setActiveAlarm(null);
  };

  if (!activeAlarm) return null;

  const stopLabel =
    language === 'ar'
      ? 'إيقاف المنبه'
      : language === 'en'
      ? 'Stop Alarm'
      : 'ڕاگرتنی زەنگ و داخستن';

  const headerLabel =
    language === 'ar'
      ? 'تنبيه مهم!'
      : language === 'en'
      ? 'Reminder Alarm!'
      : 'زەنگی بیرخەرەوە!';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <GlassCard strong style={styles.card}>
          <View style={styles.inner}>
            <View style={[styles.iconCircle, { backgroundColor: theme.dangerSoft }]}>
              <BellRing size={34} color={theme.danger} />
            </View>
            <Text style={[styles.badge, { color: theme.danger }]}>{headerLabel}</Text>
            <Text style={[styles.title, { color: theme.text }]}>{activeAlarm.title}</Text>
            {!!activeAlarm.note && (
              <Text style={[styles.note, { color: theme.textSecondary }]}>{activeAlarm.note}</Text>
            )}
            <Pressable
              onPress={handleDismiss}
              style={[styles.stopBtn, { backgroundColor: theme.danger }]}
            >
              <Volume2 size={18} color="#FFFFFF" />
              <Text style={styles.stopBtnText}>{stopLabel}</Text>
            </Pressable>
          </View>
        </GlassCard>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 380,
  },
  inner: {
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    textAlign: 'center',
  },
  note: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  stopBtn: {
    width: '100%',
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stopBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});
