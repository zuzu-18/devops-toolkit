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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GKEService } from '../services/GKEService';
import { ErrorHandler } from '../services/ErrorHandler';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { ShimmerCard } from '../components/ShimmerLoader';
import ShimmerText from '../components/ShimmerText';
import { useTheme } from '../contexts/ThemeContext';

interface GKENamespace {
  name: string;
  id: string;
  status?: string;
  creationTimestamp?: string;
  labels?: any;
}

interface GKENamespacesScreenProps {
  clusterName: string;
  location: string;
  onBack: () => void;
  onViewPods: (namespace: string) => void;
}

export default function GKENamespacesScreen({ 
  clusterName, 
  location, 
  onBack, 
  onViewPods 
}: GKENamespacesScreenProps) {
  const { colors } = useTheme();
  const [namespaces, setNamespaces] = useState<GKENamespace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadNamespaces();
  }, []);


  const loadNamespaces = async () => {
    try {
      setIsLoading(true);
      console.log('Loading namespaces for cluster:', clusterName, 'location:', location);
      const data = await GKEService.getNamespaces(clusterName, location);
      console.log('Loaded namespaces:', data.length, data);
      
      // Handle namespace objects from API response
      const namespaceObjects = data.map((namespace: any, index: number) => {
        // If namespace is already an object, use it directly
        if (typeof namespace === 'object' && namespace !== null) {
          return {
            name: namespace.name || 'Unknown',
            id: `${namespace.name || 'unknown'}-${index}`,
            status: namespace.status,
            creationTimestamp: namespace.creation_timestamp,
            labels: namespace.labels
          };
        }
        // If namespace is a string, convert it to object
        return {
          name: namespace,
          id: `${namespace}-${index}`,
          status: undefined,
          creationTimestamp: undefined,
          labels: undefined
        };
      });
      setNamespaces(namespaceObjects);
    } catch (error) {
      console.error('Failed to load namespaces:', error);
      await ErrorHandler.handleApiError(error as Error, 'Loading namespaces');
    } finally {
      setIsLoading(false);
    }
  };


const onRefresh = async () => {
    setRefreshing(true);
    await loadNamespaces();
    setRefreshing(false);
  };

  const ShimmerNamespaceCard = () => (
    <View style={[styles.namespaceCard, { backgroundColor: colors.surface }]}>
      <View style={styles.namespaceHeader}>
        <View style={styles.namespaceInfo}>
          <ShimmerText 
            isShimmering={true}
            baseColor={colors.text}
            backgroundColor={colors.surface}
            style={styles.namespaceName}
          >
            Loading Namespace...
          </ShimmerText>
          <ShimmerText 
            isShimmering={true}
            baseColor={colors.textSecondary}
            backgroundColor={colors.surface}
            style={styles.namespaceId}
          >
            Loading ID...
          </ShimmerText>
        </View>
        <ShimmerCard>
          <View style={{ width: 60, height: 20, borderRadius: 10 }} />
        </ShimmerCard>
      </View>
      
      <View style={styles.namespaceStats}>
        <View style={styles.statItem}>
          <ShimmerCard>
            <View style={{ width: 80, height: 16 }} />
          </ShimmerCard>
        </View>
        <View style={styles.statItem}>
          <ShimmerCard>
            <View style={{ width: 100, height: 16 }} />
          </ShimmerCard>
        </View>
      </View>
    </View>
  );

  const NamespaceCard = ({ namespace }: { namespace: GKENamespace }) => {
    return (
      <TouchableOpacity
        style={[styles.namespaceCard, { backgroundColor: colors.surface }]}
        onPress={() => onViewPods(namespace.name)}
        activeOpacity={0.7}
      >
        <View style={styles.namespaceHeader}>
          <View style={styles.namespaceInfo}>
            <Text style={[styles.namespaceName, { color: colors.text }]}>{namespace.name}</Text>
            <Text style={[styles.namespaceType, { color: colors.textSecondary }]}>
              Kubernetes Namespace
            </Text>
          </View>
          <View style={styles.namespaceActions}>
            <TouchableOpacity
              style={styles.viewPodsButton}
              onPress={() => onViewPods(namespace.name)}
            >
              <Ionicons name="cube" size={16} color={colors.primary} />
              <Text style={[styles.viewPodsText, { color: colors.primary }]}>View Pods</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (isLoading && namespaces.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.text}
              backgroundColor={colors.background}
              style={styles.headerTitle}
            >
              Namespaces
            </ShimmerText>
            <ShimmerText 
              isShimmering={true}
              baseColor={colors.textSecondary}
              backgroundColor={colors.background}
              style={styles.headerSubtitle}
            >
              in {clusterName}
            </ShimmerText>
          </View>
          <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
            <Ionicons name="refresh" size={24} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
        
        <View style={styles.listContainer}>
          {Array.from({ length: 6 }).map((_, index) => (
            <ShimmerNamespaceCard key={index} />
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
          Namespaces
        </Text>
        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
          in {clusterName}
        </Text>
        </View>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={refreshing ? [] : namespaces}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <NamespaceCard namespace={item} />}
        refreshControl={
          <RefreshControl 
            refreshing={false} 
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={[]}
          />
        }
        ListHeaderComponent={
          refreshing ? (
            <View style={styles.listContainer}>
              {Array.from({ length: 6 }).map((_, index) => (
                <ShimmerNamespaceCard key={`shimmer-${index}`} />
              ))}
            </View>
          ) : null
        }
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <EmptyState
            icon="folder-outline"
            title="No namespaces found"
            subtitle="Pull to refresh or check your cluster configuration"
            onAction={onRefresh}
          />
        }
      />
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
  namespaceCard: {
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
  namespaceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  namespaceInfo: {
    flex: 1,
  },
  namespaceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 4,
  },
  namespaceId: {
    fontSize: 13,
    color: '#7f8c8d',
  },
  namespaceType: {
    fontSize: 13,
    color: '#7f8c8d',
  },
  namespaceActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewPodsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e0f2fe',
  },
  viewPodsText: {
    fontSize: 13,
    color: '#2563eb',
    marginLeft: 4,
    fontWeight: '500',
  },
  namespaceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  statItem: {
    flex: 1,
    marginHorizontal: 4,
  },
});
