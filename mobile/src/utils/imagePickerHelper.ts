import * as ImagePicker from 'expo-image-picker';
import { showThemedAlert } from '../context/AlertContext';

export interface ImagePickOptions {
  allowsEditing?: boolean;
  aspect?: [number, number];
  quality?: number;
}

/**
 * Launch device camera directly so user can snap a bill/receipt or profile photo right now.
 */
export async function takePhotoWithCamera(options?: ImagePickOptions): Promise<ImagePicker.ImagePickerAsset | null> {
  try {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showThemedAlert(
        'Camera Permission Required',
        'Camera access is required to take photos of receipts or profile pictures.',
        [{ text: 'OK' }],
        'warning'
      );
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: options?.allowsEditing ?? false,
      aspect: options?.aspect,
      quality: options?.quality ?? 0.7,
      base64: true
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return result.assets[0];
    }
    return null;
  } catch (err: any) {
    console.error('[takePhotoWithCamera] Error:', err);
    showThemedAlert('Camera Error', err.message || 'Failed to capture photo.', [{ text: 'OK' }], 'error');
    return null;
  }
}

/**
 * Launch photo library / gallery so user can select an existing image.
 */
export async function pickImageFromGallery(options?: ImagePickOptions): Promise<ImagePicker.ImagePickerAsset | null> {
  try {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showThemedAlert(
        'Photo Library Permission Required',
        'Photo library access is required to select receipt photos or profile pictures.',
        [{ text: 'OK' }],
        'warning'
      );
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: options?.allowsEditing ?? false,
      aspect: options?.aspect,
      quality: options?.quality ?? 0.7,
      base64: true
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return result.assets[0];
    }
    return null;
  } catch (err: any) {
    console.error('[pickImageFromGallery] Error:', err);
    showThemedAlert('Gallery Error', err.message || 'Failed to select photo.', [{ text: 'OK' }], 'error');
    return null;
  }
}
