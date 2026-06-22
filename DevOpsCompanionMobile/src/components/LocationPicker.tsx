import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  Alert,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../contexts/ThemeContext';
import { GKEService } from '../services/GKEService';

interface LocationPickerProps {
  selectedLocation: string;
  onLocationChange: (location: string) => void;
  visible: boolean;
  onClose: () => void;
}

const { width } = Dimensions.get('window');

export default function LocationPicker({
  selectedLocation,
  onLocationChange,
  visible,
  onClose,
}: LocationPickerProps) {
  const { colors } = useTheme();
  const [tempLocation, setTempLocation] = useState(selectedLocation);
  const pickerRef = useRef<Picker<string>>(null);

  useEffect(() => {
    setTempLocation(selectedLocation);
  }, [selectedLocation, visible]);

  const locations = GKEService.getDefaultLocations();

  const triggerHapticFeedback = (type: 'impactMedium' | 'impactLight' | 'selection') => {
    try {
      if (Platform.OS === 'ios') {
        switch (type) {
          case 'impactMedium':
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            break;
          case 'impactLight':
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            break;
          case 'selection':
            Haptics.selectionAsync();
            break;
        }
      }
    } catch (error) {
      console.log('Haptic feedback not available:', error);
    }
  };

  const handleConfirm = () => {
    onLocationChange(tempLocation);
    onClose();
    triggerHapticFeedback('impactMedium');
  };

  const handleCancel = () => {
    setTempLocation(selectedLocation);
    onClose();
    triggerHapticFeedback('impactLight');
  };

  const handlePickerChange = (value: string) => {
    setTempLocation(value);
    triggerHapticFeedback('selection');
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={handleCancel}
    >
      <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
        <View style={[styles.pickerContainer, { backgroundColor: colors.modalBackground }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={handleCancel} style={styles.cancelButton}>
              <Text style={[styles.cancelButtonText, { color: colors.primary }]}>Cancel</Text>
            </TouchableOpacity>
            
            <Text style={[styles.title, { color: colors.text }]}>Select Location</Text>
            
            <TouchableOpacity onPress={handleConfirm} style={styles.confirmButton}>
              <Text style={[styles.confirmButtonText, { color: colors.primary }]}>Done</Text>
            </TouchableOpacity>
          </View>

          {/* Picker */}
          <View style={styles.pickerWrapper}>
            <Picker
              ref={pickerRef}
              selectedValue={tempLocation}
              onValueChange={handlePickerChange}
              style={[styles.picker, { backgroundColor: colors.modalBackground }]}
              itemStyle={[styles.pickerItem, { color: colors.text }]}
            >
              {locations.map((location) => (
                <Picker.Item
                  key={location.value}
                  label={location.label}
                  value={location.value}
                  color={colors.text}
                />
              ))}
            </Picker>
          </View>

          {/* Location Info */}
          <View style={[styles.infoContainer, { backgroundColor: colors.surface }]}>
            <Ionicons name="information-circle" size={16} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
              This will load clusters from the selected GCP region
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  pickerContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '60%',
    minHeight: '40%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  confirmButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  pickerWrapper: {
    flex: 1,
    paddingHorizontal: 20,
  },
  picker: {
    height: 200,
  },
  pickerItem: {
    fontSize: 18,
    fontWeight: '500',
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 8,
  },
  infoText: {
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
});
