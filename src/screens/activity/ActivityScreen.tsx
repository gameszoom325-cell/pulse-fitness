import { Ionicons } from '@expo/vector-icons';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { MetricBadge } from '../../components/MetricBadge';
import { RouteMap } from '../../components/RouteMap';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import {
  drainBackgroundLocationBuffer,
  requestGpsPermissions,
  startBackgroundGpsUpdates,
  stopBackgroundGpsUpdates,
  subscribeBackgroundLocation,
  watchForegroundGps,
} from '../../services/location';
import {
  checkPedometerAvailability,
  requestPedometerPermission,
  watchLiveStepCount,
} from '../../services/sensors';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { GpsActivityType, GpsPoint } from '../../types/database';
import type { MainTabParamList } from '../../types/navigation';
import {
  calculatePaceSecPerKm,
  computeRouteDistanceMeters,
  estimateCaloriesFromMET,
  estimateStepsFromDistanceMeters,
} from '../../utils/calculations';
import {
  formatDistance,
  formatDuration,
  formatPace,
  generateId,
} from '../../utils/formatters';

type TrackingState = 'idle' | 'active' | 'paused';

export const ActivityScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { saveGpsActivity, addManualSteps, todayActivity, syncDeviceSteps } = useData();
  const route = useRoute<RouteProp<MainTabParamList, 'Activity'>>();

  const distUnit = user?.distanceUnit ?? 'km';

  const [activityType, setActivityType] = useState<GpsActivityType>('run');
  const [status, setStatus] = useState<TrackingState>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [routePoints, setRoutePoints] = useState<GpsPoint[]>([]);
  const [sensorSteps, setSensorSteps] = useState(0);
  const [hasMeasuredSteps, setHasMeasuredSteps] = useState(false);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [startedAtIso, setStartedAtIso] = useState<string | null>(null);
  const [manualStepInput, setManualStepInput] = useState('');

  const fgSubRef = useRef<Location.LocationSubscription | null>(null);
  const bgUnsubRef = useRef<(() => void) | null>(null);
  const pedoUnsubRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (route.params?.quickStart && status === 'idle') {
      setActivityType(route.params.quickStart);
    }
  }, [route.params?.quickStart, status]);

  const cleanupSubscriptions = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    fgSubRef.current?.remove();
    fgSubRef.current = null;
    bgUnsubRef.current?.();
    bgUnsubRef.current = null;
    pedoUnsubRef.current?.();
    pedoUnsubRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupSubscriptions();
    };
  }, [cleanupSubscriptions]);

  const distanceM = computeRouteDistanceMeters(routePoints);
  const avgPaceSecPerKm = calculatePaceSecPerKm(distanceM, elapsedSec);

  const currentPaceSecPerKm = (() => {
    if (routePoints.length < 2) return null;
    const recent = routePoints.slice(-6);
    const d = computeRouteDistanceMeters(recent);
    const dt = (recent[recent.length - 1].timestamp - recent[0].timestamp) / 1000;
    return calculatePaceSecPerKm(d, dt);
  })();

  const displayedSteps = hasMeasuredSteps
    ? sensorSteps
    : estimateStepsFromDistanceMeters(distanceM, user?.heightCm ?? null, activityType);

  const met = activityType === 'run' ? 9.5 : activityType === 'hike' ? 6.0 : 3.8;
  const estCalories = estimateCaloriesFromMET(met, user?.weightKg ?? null, elapsedSec);

  const startTracking = async () => {
    setPermissionNotice(null);
    const perms = await requestGpsPermissions();
    if (!perms.foreground) {
      setPermissionNotice(perms.message);
      return;
    }
    if (!perms.background) {
      setPermissionNotice(perms.message);
    }

    const pedoAvail = await checkPedometerAvailability();
    if (pedoAvail.available) {
      const granted = pedoAvail.granted || (await requestPedometerPermission());
      if (granted) {
        setHasMeasuredSteps(true);
        pedoUnsubRef.current = watchLiveStepCount((steps) => setSensorSteps(steps));
      }
    } else {
      setHasMeasuredSteps(false);
    }

    setRoutePoints([]);
    setSensorSteps(0);
    setElapsedSec(0);
    setStartedAtIso(new Date().toISOString());
    setStatus('active');

    timerRef.current = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    bgUnsubRef.current = subscribeBackgroundLocation((pts) => {
      setRoutePoints((prev) => [...prev, ...pts]);
    });

    await startBackgroundGpsUpdates();
    fgSubRef.current = await watchForegroundGps((pt) => {
      setRoutePoints((prev) => [...prev, pt]);
    });
  };

  const pauseTracking = async () => {
    cleanupSubscriptions();
    await stopBackgroundGpsUpdates();
    const buffered = drainBackgroundLocationBuffer();
    if (buffered.length) {
      setRoutePoints((prev) => [...prev, ...buffered]);
    }
    setStatus('paused');
  };

  const resumeTracking = async () => {
    setStatus('active');
    timerRef.current = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    bgUnsubRef.current = subscribeBackgroundLocation((pts) => {
      setRoutePoints((prev) => [...prev, ...pts]);
    });
    await startBackgroundGpsUpdates();
    fgSubRef.current = await watchForegroundGps((pt) => {
      setRoutePoints((prev) => [...prev, pt]);
    });
    if (hasMeasuredSteps) {
      pedoUnsubRef.current = watchLiveStepCount((steps) => setSensorSteps((prev) => prev + steps));
    }
  };

  const finishTracking = async () => {
    cleanupSubscriptions();
    await stopBackgroundGpsUpdates();
    const buffered = drainBackgroundLocationBuffer();
    const finalPoints = buffered.length ? [...routePoints, ...buffered] : routePoints;
    const finalDistance = computeRouteDistanceMeters(finalPoints);

    if (elapsedSec < 5 && finalDistance < 5) {
      setStatus('idle');
      setElapsedSec(0);
      setRoutePoints([]);
      setSensorSteps(0);
      return;
    }

    const clientId = generateId('gps');
    await saveGpsActivity({
      id: clientId,
      clientId,
      userId: user?.id ?? 'guest',
      activityType,
      startedAt: startedAtIso ?? new Date(Date.now() - elapsedSec * 1000).toISOString(),
      endedAt: new Date().toISOString(),
      durationSec: elapsedSec,
      distanceM: finalDistance,
      avgPaceSecPerKm: calculatePaceSecPerKm(finalDistance, elapsedSec),
      steps: hasMeasuredSteps
        ? sensorSteps
        : estimateStepsFromDistanceMeters(finalDistance, user?.heightCm ?? null, activityType),
      estimatedCalories: estimateCaloriesFromMET(met, user?.weightKg ?? null, elapsedSec),
      routePoints: finalPoints,
      dataSources: {
        distance: finalPoints.length >= 2 ? 'gps' : 'estimated',
        steps: hasMeasuredSteps ? 'measured' : 'estimated',
        calories: 'estimated',
      },
    });

    Alert.alert(
      'Activity Saved',
      `${activityType.toUpperCase()} · ${formatDistance(finalDistance, distUnit)} in ${formatDuration(elapsedSec)}`
    );
    setStatus('idle');
    setElapsedSec(0);
    setRoutePoints([]);
    setSensorSteps(0);
    setStartedAtIso(null);
  };

  const handleAddManualSteps = async () => {
    const val = Number(manualStepInput);
    if (!Number.isFinite(val) || val <= 0) return;
    await addManualSteps(val);
    setManualStepInput('');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[TYPOGRAPHY.title, { color: colors.text, marginBottom: 4 }]}>Activity</Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: SPACING.md }]}>
            Live GPS walk & run tracking with background support
          </Text>

          {/* Activity Mode Switch */}
          {status === 'idle' ? (
            <View style={styles.typeRow}>
              {(['walk', 'run', 'hike'] as GpsActivityType[]).map((t) => {
                const active = activityType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setActivityType(t)}
                    style={[
                      styles.typePill,
                      {
                        backgroundColor: active ? colors.accent : colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeText,
                        { color: active ? colors.accentText : colors.textSecondary },
                      ]}
                    >
                      {t[0].toUpperCase() + t.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {permissionNotice ? (
            <View style={[styles.notice, { backgroundColor: colors.surface }]}>
              <Ionicons name="information-circle-outline" size={18} color={colors.warning} />
              <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                {permissionNotice}
              </Text>
            </View>
          ) : null}

          {/* Route Map */}
          <RouteMap points={routePoints} height={210} />

          {/* Hero Live Stats */}
          <View style={styles.heroStats}>
            <Text style={[styles.heroDistance, { color: colors.text }]}>
              {formatDistance(distanceM, distUnit)}
            </Text>
            <MetricBadge source={routePoints.length >= 2 ? 'gps' : 'estimated'} />
          </View>

          <View style={[styles.metricsGrid, { borderTopColor: colors.divider, borderBottomColor: colors.divider }]}>
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {formatDuration(elapsedSec)}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Duration</Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {formatPace(currentPaceSecPerKm, distUnit)}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Current Pace</Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {formatPace(avgPaceSecPerKm, distUnit)}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Avg Pace</Text>
            </View>
          </View>

          <View style={styles.secondaryMetrics}>
            <View style={styles.secItem}>
              <Text style={[styles.secValue, { color: colors.text }]}>
                {displayedSteps.toLocaleString()}
              </Text>
              <View style={styles.secLabelRow}>
                <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Steps</Text>
                <MetricBadge source={hasMeasuredSteps ? 'measured' : 'estimated'} />
              </View>
            </View>
            <View style={styles.secItem}>
              <Text style={[styles.secValue, { color: colors.text }]}>{estCalories} kcal</Text>
              <View style={styles.secLabelRow}>
                <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Calories</Text>
                <MetricBadge source="estimated" />
              </View>
            </View>
          </View>

          {/* Controls */}
          <View style={styles.controls}>
            {status === 'idle' ? (
              <Button
                title={`Start ${activityType[0].toUpperCase() + activityType.slice(1)}`}
                onPress={startTracking}
                style={styles.fullBtn}
              />
            ) : status === 'active' ? (
              <View style={styles.dualRow}>
                <Button
                  title="Pause"
                  variant="secondary"
                  onPress={pauseTracking}
                  style={styles.halfBtn}
                />
                <Button
                  title="Finish"
                  variant="danger"
                  onPress={finishTracking}
                  style={styles.halfBtn}
                />
              </View>
            ) : (
              <View style={styles.dualRow}>
                <Button
                  title="Resume"
                  onPress={resumeTracking}
                  style={styles.halfBtn}
                />
                <Button
                  title="Finish"
                  variant="danger"
                  onPress={finishTracking}
                  style={styles.halfBtn}
                />
              </View>
            )}
          </View>

          {/* Daily Sensor Sync / Manual Log */}
          <View style={[styles.dailySection, { borderTopColor: colors.divider }]}>
            <View style={styles.dailyHeader}>
              <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>Today’s Steps</Text>
              <MetricBadge source={todayActivity.stepsSource} />
            </View>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginBottom: 12 }]}>
              {todayActivity.steps.toLocaleString()} steps recorded today ·{' '}
              {formatDistance(
                todayActivity.walkingDistanceM + todayActivity.runningDistanceM,
                distUnit
              )}
            </Text>
            <Button
              title="Sync Device Pedometer"
              variant="secondary"
              onPress={async () => {
                const res = await syncDeviceSteps();
                if (res.steps === null) {
                  Alert.alert(
                    'Sensor Unavailable',
                    'Pedometer data is not available on this device/browser. You can add steps manually below.'
                  );
                } else {
                  Alert.alert('Steps Synced', `${res.steps.toLocaleString()} measured steps today.`);
                }
              }}
              style={{ marginBottom: 16 }}
            />
            <View style={styles.manualRow}>
              <View style={{ flex: 1 }}>
                <Input
                  placeholder="Add steps manually (e.g. 1500)"
                  keyboardType="number-pad"
                  value={manualStepInput}
                  onChangeText={setManualStepInput}
                />
              </View>
              <Button
                title="Add"
                variant="secondary"
                onPress={handleAddManualSteps}
                style={styles.addBtn}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: 110,
  },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: SPACING.md },
  typePill: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  typeText: { fontSize: 14, fontWeight: '600' },
  notice: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    marginBottom: SPACING.md,
  },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 18 },
  heroStats: {
    alignItems: 'center',
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
    gap: 6,
  },
  heroDistance: {
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -1.4,
  },
  metricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  metricCell: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 18, fontWeight: '700' },
  metricLabel: { fontSize: 12, marginTop: 2 },
  secondaryMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: SPACING.md,
  },
  secItem: { alignItems: 'center', gap: 4 },
  secValue: { fontSize: 20, fontWeight: '700' },
  secLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  controls: { marginVertical: SPACING.md },
  fullBtn: { width: '100%' },
  dualRow: { flexDirection: 'row', gap: 12 },
  halfBtn: { flex: 1 },
  dailySection: {
    marginTop: SPACING.lg,
    paddingTop: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dailyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  addBtn: {
    height: 48,
    minHeight: 48,
    paddingHorizontal: 20,
  },
});
