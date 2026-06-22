import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Switch,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthService } from '../services/AuthService';
import { BiometricService } from '../services/BiometricService';
import { instanceCache } from '../services/InstanceCache';
import { useTheme } from '../contexts/ThemeContext';

interface SettingsScreenProps {
  onLogout: () => Promise<void>;
}

export default function SettingsScreen({ onLogout }: SettingsScreenProps) {
  const { colors, theme, isDark, setTheme, toggleTheme } = useTheme();
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [authMethod, setAuthMethod] = useState('');
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [cacheStatus, setCacheStatus] = useState<{
    hasCachedInstances: boolean;
    cacheSize: number;
    lastUpdated: string | null;
  }>({
    hasCachedInstances: false,
    cacheSize: 0,
    lastUpdated: null,
  });

  useEffect(() => {
    checkBiometricAvailability();
    checkCacheStatus();
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      const available = await BiometricService.isAvailable();
      setBiometricAvailable(available);
      
      if (available) {
        const method = await BiometricService.getAuthenticationMethodName();
        setAuthMethod(method);
      }
    } catch (error) {
      console.error('Failed to check biometric availability:', error);
    }
  };

  const checkCacheStatus = () => {
    try {
      const cachedInstances = instanceCache.getInstances();
      const hasValidCache = instanceCache.hasValidCache();
      
      setCacheStatus({
        hasCachedInstances: hasValidCache,
        cacheSize: cachedInstances ? cachedInstances.length : 0,
        lastUpdated: hasValidCache ? new Date().toLocaleString() : null,
      });
    } catch (error) {
      console.error('Failed to check cache status:', error);
    }
  };

  const handleLogout = async () => {
    console.log('SettingsScreen: Logout button pressed');
    setLogoutModalVisible(true);
  };

  const confirmLogout = async () => {
    try {
      console.log('SettingsScreen: User confirmed logout, calling onLogout...');
      setLogoutModalVisible(false);
      await onLogout();
      console.log('SettingsScreen: onLogout completed');
    } catch (error) {
      console.error('SettingsScreen: Logout failed:', error);
      Alert.alert('Error', 'Failed to logout');
    }
  };


  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'Are you sure you want to clear the instance cache? This will force fresh data to be fetched on next load.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear Cache', 
          style: 'destructive',
          onPress: () => {
            try {
              instanceCache.clear();
              checkCacheStatus(); // Refresh cache status
              Alert.alert('Success', 'Cache cleared successfully');
            } catch (error) {
              console.error('Failed to clear cache:', error);
              Alert.alert('Error', 'Failed to clear cache');
            }
          }
        }
      ]
    );
  };

  const handleTestBiometric = async () => {
    try {
      const success = await BiometricService.authenticate('Test biometric authentication');
      Alert.alert(
        'Biometric Test',
        success ? 'Biometric authentication successful!' : 'Biometric authentication failed'
      );
    } catch (error) {
      Alert.alert('Error', 'Biometric test failed');
    }
  };

  const handleThemeChange = () => {
    Alert.alert(
      'Choose Theme',
      'Select your preferred theme',
      [
        { text: 'Light', onPress: () => setTheme('light') },
        { text: 'Dark', onPress: () => setTheme('dark') },
        { text: 'System', onPress: () => setTheme('system') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const getThemeDisplayName = () => {
    switch (theme) {
      case 'light': return 'Light';
      case 'dark': return 'Dark';
      case 'system': return 'System';
      default: return 'System';
    }
  };


  const SettingItem = ({ 
    icon, 
    title, 
    subtitle, 
    onPress, 
    rightElement,
    danger = false 
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    danger?: boolean;
  }) => (
    <TouchableOpacity 
      style={[styles.settingItem, { backgroundColor: colors.surface, borderBottomColor: colors.border }]} 
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={styles.settingLeft}>
        <View style={[
          styles.settingIcon, 
          { backgroundColor: danger ? colors.error + '20' : colors.primary + '20' },
          danger && styles.dangerIcon
        ]}>
          <Ionicons 
            name={icon} 
            size={20} 
            color={danger ? colors.error : colors.primary} 
          />
        </View>
        <View style={styles.settingContent}>
          <Text style={[
            styles.settingTitle, 
            { color: colors.text },
            danger && { color: colors.error }
          ]}>
            {title}
          </Text>
          {subtitle && (
            <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      {rightElement || (onPress && (
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      ))}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            Configure your DevOps Companion
          </Text>
        </View>

        {/* Appearance Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
          
          <SettingItem
            icon={isDark ? "moon" : "sunny"}
            title="Theme"
            subtitle={`Currently using ${getThemeDisplayName()} theme`}
            onPress={handleThemeChange}
            rightElement={
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: colors.textSecondary, marginRight: 8 }}>
                  {getThemeDisplayName()}
                </Text>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </View>
            }
          />
        </View>

        {/* Security Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Security</Text>
          
          <SettingItem
            icon="shield-checkmark"
            title="Biometric Authentication"
            subtitle={biometricAvailable ? `${authMethod} available` : 'Not available on this device'}
            rightElement={
              <Switch
                value={biometricEnabled}
                onValueChange={setBiometricEnabled}
                disabled={!biometricAvailable}
                trackColor={{ false: colors.border, true: colors.primary + '40' }}
                thumbColor={biometricEnabled ? colors.primary : colors.textMuted}
              />
            }
          />

          {biometricAvailable && (
            <SettingItem
              icon="finger-print"
              title="Test Biometric"
              subtitle="Test your biometric authentication"
              onPress={handleTestBiometric}
            />
          )}
        </View>

        {/* Cache Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Cache Status</Text>
          
          <View style={[styles.cacheStatusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.cacheStatusHeader}>
              <Ionicons 
                name={cacheStatus.hasCachedInstances ? "checkmark-circle" : "close-circle"} 
                size={20} 
                color={cacheStatus.hasCachedInstances ? colors.success : colors.error} 
              />
              <Text style={[styles.cacheStatusTitle, { color: colors.text }]}>
                {cacheStatus.hasCachedInstances ? 'Cache Active' : 'No Cache'}
              </Text>
            </View>
            
            <View style={styles.cacheStatusDetails}>
              <Text style={[styles.cacheStatusDetail, { color: colors.textSecondary }]}>
                <Text style={[styles.cacheStatusLabel, { color: colors.text }]}>Instances:</Text> {cacheStatus.cacheSize}
              </Text>
              {cacheStatus.lastUpdated && (
                <Text style={[styles.cacheStatusDetail, { color: colors.textSecondary }]}>
                  <Text style={[styles.cacheStatusLabel, { color: colors.text }]}>Last Updated:</Text> {cacheStatus.lastUpdated}
                </Text>
              )}
            </View>
          </View>

          <SettingItem
            icon="refresh"
            title="Refresh Cache Status"
            subtitle="Update cache information"
            onPress={checkCacheStatus}
          />
          
          <SettingItem
            icon="trash"
            title="Clear Cache"
            subtitle="Remove all cached instance data"
            onPress={handleClearCache}
            danger={true}
          />
        </View>

        {/* Data Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Data</Text>
          
          {/* Cache management moved to Cache Status section above */}
        </View>

        {/* About Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>About</Text>
          
          <SettingItem
            icon="information-circle"
            title="App Version"
            subtitle="1.0.0"
          />
          
          <SettingItem
            icon="code-slash"
            title="Backend API"
            subtitle="http://127.0.0.1:8000"
          />
          
          <SettingItem
            icon="rocket"
            title="DevOps Companion"
            subtitle="Mobile DevOps Management Platform"
          />
        </View>

        {/* Logout Section */}
        <View style={styles.section}>
          <SettingItem
            icon="log-out"
            title="Logout"
            subtitle="Sign out of your account"
            onPress={handleLogout}
            danger={true}
          />
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.text }]}>
            DevOps Companion Mobile
          </Text>
          <Text style={[styles.footerSubtext, { color: colors.textSecondary }]}>
            AWS Lightsail • Google Kubernetes Engine
          </Text>
        </View>
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={logoutModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setLogoutModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.modalBackground }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Ionicons name="log-out" size={24} color={colors.error} />
              <Text style={[styles.modalTitle, { color: colors.text }]}>Logout</Text>
            </View>
            
            <View style={styles.modalBody}>
              <Text style={[styles.modalMessage, { color: colors.textSecondary }]}>
                Are you sure you want to logout?
              </Text>
            </View>
            
            <View style={[styles.modalActions, { borderTopColor: colors.border }]}>
              <TouchableOpacity
                style={[styles.modalCancelButton, { borderRightColor: colors.border }]}
                onPress={() => setLogoutModalVisible(false)}
              >
                <Text style={[styles.modalCancelButtonText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.modalConfirmButton}
                onPress={confirmLogout}
              >
                <Text style={[styles.modalConfirmButtonText, { color: colors.error }]}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 24,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    paddingHorizontal: 24,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  dangerIcon: {
    // Dynamic background color applied via style prop
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  dangerText: {
    // Dynamic color applied via style prop
  },
  settingSubtitle: {
    fontSize: 14,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  footerText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 16,
    padding: 0,
    width: '80%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 12,
  },
  modalBody: {
    padding: 20,
  },
  modalMessage: {
    fontSize: 16,
    lineHeight: 24,
  },
  modalActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderRightWidth: 1,
  },
  modalCancelButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  modalConfirmButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  modalConfirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  cacheStatusCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    marginHorizontal: 24,
  },
  cacheStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cacheStatusTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  cacheStatusDetails: {
    gap: 8,
  },
  cacheStatusDetail: {
    fontSize: 14,
    lineHeight: 20,
  },
  cacheStatusLabel: {
    fontWeight: '500',
  },
});
