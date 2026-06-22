import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Platform,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GKEService, GKEPod } from '../services/GKEService';
import { BiometricService } from '../services/BiometricService';
import { ErrorHandler } from '../services/ErrorHandler';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { ShimmerCard, ShimmerList } from '../components/ShimmerLoader';
import ShimmerText from '../components/ShimmerText';
import { useTheme } from '../contexts/ThemeContext';

interface GKEPodsScreenProps {
  clusterName: string;
  location: string;
  namespace: string;
  onBack: () => void;
  onNavigateToAdvanced?: (resourceType: 'deployments' | 'services' | 'ingresses' | 'secrets' | 'service-accounts') => void;
}

export default function GKEPodsScreen({ 
  clusterName, 
  location, 
  namespace, 
  onBack,
  onNavigateToAdvanced
}: GKEPodsScreenProps) {
  const { colors } = useTheme();
  const [pods, setPods] = useState<GKEPod[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPod, setSelectedPod] = useState<GKEPod | null>(null);
  const [optionsModalVisible, setOptionsModalVisible] = useState(false);
  const [podDetailsModalVisible, setPodDetailsModalVisible] = useState(false);
  const [podDetails, setPodDetails] = useState<any>(null);
  const [showAdvancedOperations, setShowAdvancedOperations] = useState(false);
  
  // Loading states for pod operations
  const [isRestartingPod, setIsRestartingPod] = useState(false);
  const [isScalingDeployment, setIsScalingDeployment] = useState(false);
  const [isDescribingPod, setIsDescribingPod] = useState(false);
  const [isViewingLogs, setIsViewingLogs] = useState(false);

  const getAgeFromTimestamp = (timestamp: string): string => {
    try {
      const created = new Date(timestamp);
      const now = new Date();
      const diffMs = now.getTime() - created.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      
      if (diffDays > 0) {
        return `${diffDays}d${diffHours}h`;
      } else if (diffHours > 0) {
        return `${diffHours}h${diffMinutes}m`;
      } else {
        return `${diffMinutes}m`;
      }
    } catch (error) {
      return 'Unknown';
    }
  };

  const getReadyState = (pod: GKEPod): string => {
    try {
      // Check if pod has containers array
      if (pod.containers && Array.isArray(pod.containers)) {
        const totalContainers = pod.containers.length;
        const readyContainers = pod.containers.filter((container: any) => container.ready).length;
        return `${readyContainers}/${totalContainers}`;
      }
      
      // Fallback to status.ready if containers array not available
      if (pod.status?.ready !== undefined) {
        return pod.status.ready ? '1/1' : '0/1';
      }
      
      return '0/1';
    } catch (error) {
      return '0/1';
    }
  };

  useEffect(() => {
    console.log('GKEPodsScreen: useEffect triggered with:', { clusterName, location, namespace });
    loadPods();
    
    // Set up auto-refresh every 30 seconds for real-time pod status updates
    const refreshInterval = setInterval(() => {
      console.log('GKEPodsScreen: Auto-refreshing pods...');
      loadPods();
    }, 30000); // 30 seconds
    
    return () => {
      clearInterval(refreshInterval);
    };
  }, [clusterName, location, namespace]);

  const loadPods = async () => {
    try {
      setIsLoading(true);
      console.log('GKEPodsScreen: Loading pods for cluster:', clusterName, 'namespace:', namespace, 'location:', location);
      
      let data: GKEPod[];
      
      if (namespace === 'all') {
        // Load all pods across all namespaces
        console.log('GKEPodsScreen: Calling getAllPods API...');
        data = await GKEService.getAllPods(clusterName, location);
        console.log('GKEPodsScreen: Loaded all pods:', data.length, data);
      } else {
        // Load pods for specific namespace
        console.log('GKEPodsScreen: Calling getPods API for namespace:', namespace);
        data = await GKEService.getPods(clusterName, location, namespace);
        console.log('GKEPodsScreen: Loaded pods for namespace:', data.length, data);
      }
      
      if (!data || !Array.isArray(data)) {
        console.error('GKEPodsScreen: Invalid data received:', data);
        data = [];
      }
      
      console.log('GKEPodsScreen: Setting pods state with', data.length, 'pods');
      setPods(data);
    } catch (error) {
      console.error('GKEPodsScreen: Failed to load pods:', error);
      console.error('GKEPodsScreen: Error details:', error);
      await ErrorHandler.handleApiError(error as Error, 'Loading pods');
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPods();
    setRefreshing(false);
  };

  const handlePodOptions = (pod: GKEPod) => {
    setSelectedPod(pod);
    setOptionsModalVisible(true);
  };

  const handleRestartPod = async () => {
    if (!selectedPod) return;
    
    try {
      setIsRestartingPod(true);
      
      // Check if biometric authentication is available
      const isBiometricAvailable = await BiometricService.isAvailable();
      
      if (isBiometricAvailable) {
        // Require biometric authentication for pod restart
        const authMethod = await BiometricService.getAuthenticationMethodName();
        const authenticated = await BiometricService.authenticateForCriticalAction(
          `Restart pod "${selectedPod.name}"`
        );
        
        if (!authenticated) {
          Alert.alert('Authentication Required', `Please authenticate with ${authMethod} to restart pods.`);
          return;
        }
      } else {
        // Fallback: Show confirmation dialog if biometric is not available
        const confirmed = await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Confirm Pod Restart',
            `Are you sure you want to restart pod "${selectedPod.name}"?`,
            [
              { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
              { text: 'Restart', onPress: () => resolve(true), style: 'destructive' }
            ]
          );
        });
        
        if (!confirmed) {
          return;
        }
      }

      try {
        // Call restart pod API
        await GKEService.restartPod(clusterName, location, selectedPod.namespace, selectedPod.name);
        Alert.alert('Success', 'Pod restart initiated successfully');
        setOptionsModalVisible(false);
        loadPods(); // Refresh the list
      } catch (error) {
        const errorMessage = (error as Error).message;
        
        // Handle common Kubernetes pod not found scenarios
        if (errorMessage.includes('not found') || errorMessage.includes('NotFound')) {
          Alert.alert(
            'Pod Not Found', 
            'This pod may have been terminated. The pod list will be refreshed to show current pods.',
            [
              { text: 'OK', onPress: () => loadPods() }
            ]
          );
        } else {
          Alert.alert('Error', `Failed to restart pod: ${errorMessage}`);
        }
      }
    } catch (error) {
      Alert.alert('Error', `Failed to restart pod: ${(error as Error).message}`);
    } finally {
      setIsRestartingPod(false);
    }
  };

  const handleViewLogs = async () => {
    if (!selectedPod) return;
    
    try {
      setIsViewingLogs(true);
      console.log('GKEPodsScreen: Starting get pod logs for:', selectedPod.name);
      const logs = await GKEService.getPodLogs(clusterName, location, selectedPod.namespace, selectedPod.name) as unknown as string;
      console.log('GKEPodsScreen: Received logs:', logs.length, 'log entries');
      setPodDetails({ type: 'logs', content: logs });
      setPodDetailsModalVisible(true);
      setOptionsModalVisible(false);
    } catch (error) {
      console.error('GKEPodsScreen: Get pod logs error:', error);
      const errorMessage = (error as Error).message;
      
      // Handle common Kubernetes pod not found scenarios
      if (errorMessage.includes('not found') || errorMessage.includes('NotFound')) {
        Alert.alert(
          'Pod Not Found', 
          'This pod may have been restarted or terminated. The pod list will be refreshed to show current pods.',
          [
            { text: 'OK', onPress: () => loadPods() }
          ]
        );
      } else {
        Alert.alert('Error', `Failed to get pod logs: ${errorMessage}`);
      }
    } finally {
      setIsViewingLogs(false);
    }
  };

  const handleDescribePod = async () => {
    if (!selectedPod) return;
    
    try {
      setIsDescribingPod(true);
      console.log('GKEPodsScreen: Starting describe pod for:', selectedPod.name);
      const details = await GKEService.describePod(clusterName, location, selectedPod.namespace, selectedPod.name);
      console.log('GKEPodsScreen: Received details:', details.length, 'characters');
      console.log('GKEPodsScreen: Details preview:', details.substring(0, 100));
      setPodDetails({ type: 'describe', content: details });
      setPodDetailsModalVisible(true);
      setOptionsModalVisible(false);
    } catch (error) {
      console.error('GKEPodsScreen: Describe pod error:', error);
      const errorMessage = (error as Error).message;
      
      // Handle common Kubernetes pod not found scenarios
      if (errorMessage.includes('not found') || errorMessage.includes('NotFound')) {
        Alert.alert(
          'Pod Not Found', 
          'This pod may have been restarted or terminated. The pod list will be refreshed to show current pods.',
          [
            { text: 'OK', onPress: () => loadPods() }
          ]
        );
      } else {
        Alert.alert('Error', `Failed to describe pod: ${errorMessage}`);
      }
    } finally {
      setIsDescribingPod(false);
    }
  };

  const handleScaleDeployment = async () => {
    if (!selectedPod) return;
    
    try {
      setIsScalingDeployment(true);
      console.log('GKEPodsScreen: Getting deployment name for pod:', selectedPod.name);
      
      // Get deployment name from pod's owner references or labels
      let deploymentName: string | null = null;
      
      // Check if the new method exists (for backward compatibility)
      if (typeof GKEService.getDeploymentNameFromPod === 'function') {
        deploymentName = await GKEService.getDeploymentNameFromPod(
          clusterName, 
          location, 
          selectedPod.namespace, 
          selectedPod.name
        );
      } else {
        console.log('GKEPodsScreen: getDeploymentNameFromPod method not available, using fallback');
        // Fallback: try to extract from pod name (simple approach)
        const podName = selectedPod.name;
        const parts = podName.split('-');
        if (parts.length >= 2) {
          // Take first two parts as deployment name (e.g., "deployment-1" from "deployment-1-6967fc6cc6-9sf6c")
          deploymentName = parts.slice(0, 2).join('-');
        }
      }
      
      if (!deploymentName) {
        Alert.alert('Error', 'Could not find deployment name for this pod');
        return;
      }
      
      console.log('GKEPodsScreen: Found deployment name:', deploymentName);
      
      // First check for biometric authentication before showing scale dialog
      const isBiometricAvailable = await BiometricService.isAvailable();
      
      if (isBiometricAvailable) {
        const authMethod = await BiometricService.getAuthenticationMethodName();
        const authenticated = await BiometricService.authenticateForCriticalAction(
          `Scale deployment "${deploymentName}"`
        );
        
        if (!authenticated) {
          Alert.alert('Authentication Required', `Please authenticate with ${authMethod} to scale deployments.`);
          return;
        }
      } else {
        // Fallback: Show confirmation dialog if biometric is not available
        const confirmed = await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Confirm Scale Deployment',
            `Are you sure you want to scale deployment "${deploymentName}"?`,
            [
              { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
              { text: 'Confirm', onPress: () => resolve(true), style: 'destructive' }
            ]
          );
        });
        
        if (!confirmed) {
          return;
        }
      }

      Alert.prompt(
        'Scale Deployment',
        `Enter new replica count for deployment "${deploymentName}":`,
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Scale',
            onPress: async (replicaCount?: string) => {
              if (replicaCount && !isNaN(parseInt(replicaCount))) {
                try {
                  setIsScalingDeployment(true);
                  await GKEService.scaleDeployment(clusterName, location, selectedPod.namespace, deploymentName, parseInt(replicaCount));
                  Alert.alert('Success', `Deployment ${deploymentName} scaled to ${replicaCount} replicas successfully`);
                  setOptionsModalVisible(false);
                  loadPods(); // Refresh the list
                } catch (error) {
                  Alert.alert('Error', `Failed to scale deployment: ${(error as Error).message}`);
                } finally {
                  setIsScalingDeployment(false);
                }
              } else {
                Alert.alert('Error', 'Please enter a valid number');
              }
            }
          }
        ],
        'plain-text',
        '1'
      );
    } catch (error) {
      console.error('GKEPodsScreen: Error getting deployment name:', error);
      Alert.alert('Error', `Failed to get deployment name: ${(error as Error).message}`);
    } finally {
      setIsScalingDeployment(false);
    }
  };

  const PodCard = ({ pod }: { pod: GKEPod }) => (
    <View style={[styles.podCard, { backgroundColor: colors.surface }]}>
      <View style={styles.podHeader}>
        <View style={styles.podInfo}>
          <Text style={[styles.podName, { color: colors.text }]}>{pod.name}</Text>
          <View style={styles.podStats}>
            <Text style={[styles.podStat, { color: colors.textSecondary }]}>Ready: {getReadyState(pod)}</Text>
            <Text style={[styles.podStat, { color: colors.textSecondary }]}>Age: {pod.creation_timestamp ? getAgeFromTimestamp(pod.creation_timestamp) : 'Unknown'}</Text>
          </View>
          <View style={styles.podStats}>
            <Text style={[styles.podStat, { color: colors.textSecondary }]}>CPU: {pod.cpu || '0 cores'}</Text>
            <Text style={[styles.podStat, { color: colors.textSecondary }]}>Memory: {pod.memory || '0 MB'}</Text>
            <Text style={[styles.podStat, { color: colors.textSecondary }]}>Restarts: {pod.status?.restart_count || 0}</Text>
          </View>
        </View>
        <View style={styles.podActions}>
          <StatusBadge status={pod.status?.phase || 'Unknown'} />
          <TouchableOpacity
            style={styles.optionsButton}
            onPress={() => handlePodOptions(pod)}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const ShimmerPodCard = () => (
    <View style={[styles.podCard, { backgroundColor: colors.surface }]}>
      <View style={styles.podHeader}>
        <View style={styles.podInfo}>
          <ShimmerText 
            isShimmering={true}
            baseColor={colors.text}
            backgroundColor={colors.surface}
            style={styles.podName}
          >
            Loading Pod...
          </ShimmerText>
          <View style={styles.podStats}>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.textSecondary}
              backgroundColor={colors.surface}
              style={styles.podStat}
            >
              Ready: Loading...
            </ShimmerText>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.textSecondary}
              backgroundColor={colors.surface}
              style={styles.podStat}
            >
              Age: Loading...
            </ShimmerText>
          </View>
          <View style={styles.podStats}>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.textSecondary}
              backgroundColor={colors.surface}
              style={styles.podStat}
            >
              CPU: Loading...
            </ShimmerText>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.textSecondary}
              backgroundColor={colors.surface}
              style={styles.podStat}
            >
              Memory: Loading...
            </ShimmerText>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.textSecondary}
              backgroundColor={colors.surface}
              style={styles.podStat}
            >
              Restarts: Loading...
            </ShimmerText>
          </View>
        </View>
        <View style={styles.podActions}>
          <ShimmerCard>
            <View style={{ width: 60, height: 20, borderRadius: 10 }} />
          </ShimmerCard>
          <ShimmerCard>
            <View style={[styles.optionsButton, { width: 32, height: 32 }]} />
          </ShimmerCard>
        </View>
      </View>
    </View>
  );

  if (isLoading && pods.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <View style={styles.headerTitleRow}>
              <Ionicons name="cube" size={20} color={colors.primary} />
              <Text style={[styles.headerTitle, { color: colors.text }]}>Pods</Text>
            </View>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>in {namespace}</Text>
          </View>
          <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
            <Ionicons name="refresh" size={24} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        
        <View style={styles.listContainer}>
          {Array.from({ length: 5 }).map((_, index) => (
            <ShimmerPodCard key={index} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {namespace === 'all' ? 'All Pods' : `Pods in ${namespace}`}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>{pods.length} pod{pods.length !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={refreshing ? [] : pods}
        keyExtractor={(item, index) => `${item.name}-${index}`}
        renderItem={({ item }) => <PodCard pod={item} />}
        refreshControl={
          <RefreshControl 
            refreshing={false} 
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={[]}
          />
        }
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          !isLoading ? (
            <EmptyState
              icon="cube-outline"
              title="No pods found"
              subtitle="Pull to refresh or check your namespace configuration"
              onAction={onRefresh}
            />
          ) : null
        }
        ListHeaderComponent={
          refreshing ? (
            <View style={styles.refreshShimmerContainer}>
              {Array.from({ length: 3 }).map((_, index) => (
                <ShimmerPodCard key={`refresh-${index}`} />
              ))}
            </View>
          ) : null
        }
      />

      {/* Advanced Operations Section */}
      {onNavigateToAdvanced && (
        <View style={[styles.advancedOperationsContainer, { backgroundColor: colors.surface }]}>
          <TouchableOpacity
            style={[styles.advancedOperationsToggle, { borderBottomColor: colors.border }]}
            onPress={() => setShowAdvancedOperations(!showAdvancedOperations)}
          >
            <View style={styles.advancedOperationsHeader}>
              <Ionicons name="rocket" size={20} color={colors.primary} />
              <Text style={[styles.advancedOperationsTitle, { color: colors.text }]}>Advanced Operations</Text>
            </View>
            <Ionicons 
              name={showAdvancedOperations ? "chevron-up" : "chevron-down"} 
              size={20} 
              color={colors.textMuted} 
            />
          </TouchableOpacity>
          
          {showAdvancedOperations && (
            <View style={styles.advancedOperationsGrid}>
              <TouchableOpacity
                style={[styles.advancedOperationButton, { backgroundColor: colors.background }]}
                onPress={() => onNavigateToAdvanced('deployments')}
              >
                <Ionicons name="layers" size={24} color={colors.primary} />
                <Text style={[styles.advancedOperationText, { color: colors.text }]}>Deployments</Text>
                <Text style={[styles.advancedOperationSubtext, { color: colors.textSecondary }]}>View & Manage</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.advancedOperationButton, { backgroundColor: colors.background }]}
                onPress={() => onNavigateToAdvanced('services')}
              >
                <Ionicons name="globe" size={24} color={colors.success} />
                <Text style={[styles.advancedOperationText, { color: colors.text }]}>Services</Text>
                <Text style={[styles.advancedOperationSubtext, { color: colors.textSecondary }]}>View & Download</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.advancedOperationButton, { backgroundColor: colors.background }]}
                onPress={() => onNavigateToAdvanced('ingresses')}
              >
                <Ionicons name="link" size={24} color={colors.info} />
                <Text style={[styles.advancedOperationText, { color: colors.text }]}>Ingresses</Text>
                <Text style={[styles.advancedOperationSubtext, { color: colors.textSecondary }]}>View & Manage</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.advancedOperationButton, { backgroundColor: colors.background }]}
                onPress={() => onNavigateToAdvanced('secrets')}
              >
                <Ionicons name="lock-closed" size={24} color={colors.error} />
                <Text style={[styles.advancedOperationText, { color: colors.text }]}>Secrets</Text>
                <Text style={[styles.advancedOperationSubtext, { color: colors.textSecondary }]}>View & Download</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.advancedOperationButton, { backgroundColor: colors.background }]}
                onPress={() => onNavigateToAdvanced('service-accounts')}
              >
                <Ionicons name="person" size={24} color={colors.warning} />
                <Text style={[styles.advancedOperationText, { color: colors.text }]}>Service Accounts</Text>
                <Text style={[styles.advancedOperationSubtext, { color: colors.textSecondary }]}>View & Manage</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Pod Options Modal */}
      <Modal
        visible={optionsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setOptionsModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.modalBackground }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Pod Options</Text>
              <TouchableOpacity
                onPress={() => setOptionsModalVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <TouchableOpacity
                style={[styles.optionButton, { backgroundColor: colors.surface }, isRestartingPod && styles.optionButtonDisabled]}
                onPress={handleRestartPod}
                disabled={isRestartingPod}
              >
                <Ionicons name="refresh" size={20} color={colors.primary} />
                <ShimmerText
                  isShimmering={isRestartingPod}
                  baseColor={colors.text}
                  backgroundColor={colors.surface}
                  style={StyleSheet.flatten([styles.optionText, { color: colors.text }, isRestartingPod && styles.optionTextDisabled])}
                >
                  Restart Pod
                </ShimmerText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionButton, { backgroundColor: colors.surface }, isViewingLogs && styles.optionButtonDisabled]}
                onPress={handleViewLogs}
                disabled={isViewingLogs}
              >
                <Ionicons name="document-text" size={20} color={colors.success} />
                <ShimmerText
                  isShimmering={isViewingLogs}
                  baseColor={colors.text}
                  backgroundColor={colors.surface}
                  style={StyleSheet.flatten([styles.optionText, { color: colors.text }, isViewingLogs && styles.optionTextDisabled])}
                >
                  View Logs
                </ShimmerText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionButton, { backgroundColor: colors.surface }, isDescribingPod && styles.optionButtonDisabled]}
                onPress={handleDescribePod}
                disabled={isDescribingPod}
              >
                <Ionicons name="information-circle" size={20} color={colors.info} />
                <ShimmerText
                  isShimmering={isDescribingPod}
                  baseColor={colors.text}
                  backgroundColor={colors.surface}
                  style={StyleSheet.flatten([styles.optionText, { color: colors.text }, isDescribingPod && styles.optionTextDisabled])}
                >
                  Describe Pod
                </ShimmerText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionButton, { backgroundColor: colors.surface }, isScalingDeployment && styles.optionButtonDisabled]}
                onPress={handleScaleDeployment}
                disabled={isScalingDeployment}
              >
                <Ionicons name="trending-up" size={20} color={colors.error} />
                <ShimmerText
                  isShimmering={isScalingDeployment}
                  baseColor={colors.text}
                  backgroundColor={colors.surface}
                  style={StyleSheet.flatten([styles.optionText, { color: colors.text }, isScalingDeployment && styles.optionTextDisabled])}
                >
                  Scale Deployment
                </ShimmerText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Pod Details Modal */}
      <Modal
        visible={podDetailsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setPodDetailsModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.modalBackground }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {podDetails?.type === 'logs' ? 'Pod Logs' : 'Pod Details'}
              </Text>
              <TouchableOpacity
                onPress={() => setPodDetailsModalVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <TextInput
                style={[styles.detailsText, { color: colors.text }]}
                value={podDetails?.content || 'No details available'}
                editable={false}
                multiline={true}
                scrollEnabled={true}
                textBreakStrategy="simple"
                dataDetectorTypes={[]}
                selectTextOnFocus={false}
                selectionColor={colors.primary}
              />
            </View>
            
            {/* Copy Button for Logs */}
            {podDetails?.type === 'logs' && (
              <View style={[styles.copyButtonContainer, { backgroundColor: colors.modalBackground, borderTopColor: colors.border }]}>
                <TouchableOpacity
                  style={[styles.copyButton, { backgroundColor: colors.primary }]}
                  onPress={async () => {
                    try {
                      await Clipboard.setStringAsync(podDetails.content);
                      Alert.alert('Success', 'Logs copied to clipboard!');
                    } catch (error) {
                      Alert.alert('Error', 'Failed to copy logs');
                    }
                  }}
                >
                  <Ionicons name="copy" size={16} color={colors.buttonText} />
                  <Text style={[styles.copyButtonText, { color: colors.buttonText }]}>Copy All Logs</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginLeft: 8,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  refreshButton: {
    padding: 8,
  },
  listContainer: {
    padding: 16,
  },
  refreshShimmerContainer: {
    marginBottom: 16,
  },
  podCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    }),
  },
  podHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  podInfo: {
    flex: 1,
  },
  podName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 8,
  },
  podStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  podStat: {
    fontSize: 13,
    color: '#666',
    marginRight: 16,
    marginBottom: 2,
  },
  podActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionsButton: {
    padding: 8,
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 20,
    paddingTop: 20,
    height: '85%',
    width: '98%',
    maxWidth: 600,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
  },
  closeButton: {
    padding: 4,
    marginLeft: 16,
  },
  modalBody: {
    padding: 24,
    flex: 1,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  optionText: {
    fontSize: 16,
    marginLeft: 12,
    fontWeight: '500',
  },
  optionButtonDisabled: {
    opacity: 0.6,
  },
  optionTextDisabled: {
    opacity: 0.6,
  },
  detailsText: {
    fontSize: 14,
    fontFamily: 'monospace',
    lineHeight: 20,
    flex: 1,
    textAlignVertical: 'top',
    padding: 0,
    margin: 0,
  },
  advancedOperationsContainer: {
    margin: 16,
    borderRadius: 12,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    }),
  },
  advancedOperationsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  advancedOperationsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  advancedOperationsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  advancedOperationsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 16,
  },
  advancedOperationButton: {
    width: '48%',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  advancedOperationText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  advancedOperationSubtext: {
    fontSize: 12,
    marginTop: 2,
    textAlign: 'center',
  },
  copyButtonContainer: {
    padding: 16,
    borderTopWidth: 1,
  },
  copyButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});


