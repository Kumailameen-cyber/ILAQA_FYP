// Profile picture: the avatar button and its menu (view, change, remove),
// the full-screen viewer, and the preview shown before uploading.

import { useState } from 'react';
import {
  View,
  Text,
  Image,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import AppPopup, { PopupMessage } from './AppPopup';
import RunnerAvatar from './RunnerAvatar';
import { Button } from './ui';
import { colors, fonts, radius, text } from '../theme/tokens';
import { authFetch, responseFailure } from '../services/api';
import { failureText } from '../services/errorText';
import { declaredPhotoType } from '../services/photoUpload';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const AVATAR_SIZE = 96;

type ProfilePhotoProps = {
  // Display name, for the initials shown when there is no photo.
  name: string;
  pictureUrl: string | null;
  onPictureChanged: (pictureUrl: string | null) => void;
  showNotice: (type: PopupMessage['type'], title: string, message: string) => void;
};

export default function ProfilePhoto({
  name,
  pictureUrl,
  onPictureChanged,
  showNotice,
}: ProfilePhotoProps) {
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const [confirmRemoveVisible, setConfirmRemoveVisible] = useState(false);
  // Picked and cropped, waiting for the runner to confirm the upload.
  const [selectedPhoto, setSelectedPhoto] =
    useState<ImagePicker.ImagePickerAsset | null>(null);

  const pickPhoto = async () => {
    if (uploadingPicture) return;

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showNotice('warning', 'PERMISSION REQUIRED', 'Please allow access to your photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets?.length) return;

      const image = result.assets[0];
      if (image.fileSize !== undefined && image.fileSize > MAX_PHOTO_BYTES) {
        showNotice('warning', 'IMAGE TOO LARGE', 'Please choose an image smaller than 2 MB.');
        return;
      }

      // Cropping only opens the preview. It does not upload.
      setSelectedPhoto(image);
    } catch (err) {
      console.log('Photo selection failed:', err);
      showNotice('error', 'PHOTO SELECTION FAILED', "Couldn't open that picture. Try another one.");
    }
  };

  const uploadPhoto = async () => {
    if (!selectedPhoto || uploadingPicture) return;

    try {
      setUploadingPicture(true);

      // The app's fetch (expo/fetch) cannot send React Native's { uri, name,
      // type } file object: it needs a File, whose name and type come from the
      // real file.
      const file = new File(selectedPhoto.uri);
      if (!declaredPhotoType(file.type)) {
        showNotice('error', 'UPLOAD FAILED', 'Please choose a JPEG, PNG or WebP picture.');
        return;
      }

      const formData = new FormData();
      formData.append('file', file as any);

      const response = await authFetch('/api/runner/me/profile-picture', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw await responseFailure(response);

      const data = await response.json();
      onPictureChanged(data.profilePictureUrl);
      setSelectedPhoto(null);
      showNotice('success', 'PHOTO UPDATED', 'Profile picture updated!');
    } catch (err) {
      const message = failureText(err, "Couldn't upload your picture. Try again.");
      if (message) showNotice('error', 'UPLOAD FAILED', message);
    } finally {
      setUploadingPicture(false);
    }
  };

  const removePhoto = async () => {
    if (!pictureUrl || uploadingPicture) return;

    try {
      setUploadingPicture(true);

      const response = await authFetch('/api/runner/me/profile-picture', {
        method: 'DELETE',
      });

      if (!response.ok) throw await responseFailure(response);

      onPictureChanged(null);
      showNotice('success', 'PHOTO REMOVED', 'Profile picture removed.');
    } catch (err) {
      const message = failureText(err, "Couldn't remove your picture. Try again.");
      if (message) showNotice('error', 'REMOVE FAILED', message);
    } finally {
      setUploadingPicture(false);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={styles.avatar}
        onPress={() => setMenuVisible(true)}
        disabled={uploadingPicture}
        accessibilityLabel="Change profile picture"
      >
        {/* My photo (or initials) with the crown, in the Ranks badge style. */}
        <RunnerAvatar name={name} isMine pictureUrl={pictureUrl} size={AVATAR_SIZE} crown />

        {uploadingPicture ? (
          <View style={styles.uploading}>
            <ActivityIndicator size="large" color={colors.volt} />
          </View>
        ) : (
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={15} color={colors.onVolt} />
          </View>
        )}
      </TouchableOpacity>

      {/* Full-screen photo */}
      <Modal
        visible={viewingPhoto}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingPhoto(false)}
      >
        <View style={styles.photoViewer}>
          <TouchableOpacity
            style={styles.closePhotoButton}
            onPress={() => setViewingPhoto(false)}
          >
            <Ionicons name="close" size={28} color={colors.chalk} />
          </TouchableOpacity>

          {pictureUrl && (
            <Image
              source={{ uri: pictureUrl }}
              style={styles.fullProfileImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>

      {/* Confirm the cropped photo before uploading */}
      <Modal
        visible={selectedPhoto !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!uploadingPicture) setSelectedPhoto(null);
        }}
      >
        <View style={styles.previewOverlay}>
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>PREVIEW PHOTO</Text>
            <Text style={styles.previewSubtitle}>
              Ready to update your profile picture?
            </Text>

            {selectedPhoto && (
              <Image
                source={{ uri: selectedPhoto.uri }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            )}

            <Button
              label="UPLOAD PHOTO"
              onPress={uploadPhoto}
              loading={uploadingPicture}
              style={styles.previewButton}
            />

            <Button
              label="CANCEL"
              variant="secondary"
              onPress={() => setSelectedPhoto(null)}
              disabled={uploadingPicture}
              style={styles.previewButton}
            />
          </View>
        </View>
      </Modal>

      {/* Profile picture options */}
      <Modal
        visible={menuVisible && !confirmRemoveVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={styles.menuOverlay}>
          <View style={styles.menuCard}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>PROFILE PICTURE</Text>

              <TouchableOpacity
                onPress={() => setMenuVisible(false)}
                accessibilityLabel="Close menu"
              >
                <Ionicons name="close" size={26} color={colors.chalk} />
              </TouchableOpacity>
            </View>

            {pictureUrl && (
              <TouchableOpacity
                style={styles.menuOption}
                onPress={() => {
                  setMenuVisible(false);
                  setViewingPhoto(true);
                }}
              >
                <Ionicons name="eye-outline" size={22} color={colors.volt} />
                <Text style={styles.menuOptionText}>View Photo</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.menuOption}
              onPress={() => {
                setMenuVisible(false);
                pickPhoto();
              }}
            >
              <Ionicons name="image-outline" size={22} color={colors.volt} />
              <Text style={styles.menuOptionText}>
                {pictureUrl ? 'Change Photo' : 'Upload Photo'}
              </Text>
            </TouchableOpacity>

            {pictureUrl && (
              <TouchableOpacity
                style={styles.menuOption}
                onPress={() => {
                  setMenuVisible(false);
                  setConfirmRemoveVisible(true);
                }}
              >
                <Ionicons name="trash-outline" size={22} color={colors.danger} />
                <Text style={[styles.menuOptionText, styles.removeText]}>
                  Remove Photo
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      <AppPopup
        visible={confirmRemoveVisible}
        type="confirm"
        title="REMOVE PROFILE PHOTO?"
        message="Are you sure you want to remove your profile picture?"
        confirmText="REMOVE"
        cancelText="CANCEL"
        loading={uploadingPicture}
        onClose={() => setConfirmRemoveVisible(false)}
        onConfirm={() => {
          setConfirmRemoveVisible(false);
          removePhoto();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // The top margin leaves room for the crown above the avatar.
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    marginTop: Math.round(AVATAR_SIZE * 0.45),
    marginBottom: 15,
  },
  uploading: {
    ...StyleSheet.absoluteFill,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.volt,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  photoViewer: {
    flex: 1,
    backgroundColor: colors.ink,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closePhotoButton: {
    position: 'absolute',
    top: 55,
    right: 25,
    zIndex: 10,
  },
  fullProfileImage: {
    width: '100%',
    height: '75%',
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  previewCard: {
    width: '100%',
    backgroundColor: colors.raised,
    borderRadius: radius.popup,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  previewTitle: {
    ...text.display,
    fontSize: 22,
    lineHeight: 26,
    marginBottom: 8,
  },
  previewSubtitle: {
    ...text.body,
    color: colors.text2,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 24,
  },
  previewImage: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 3,
    borderColor: colors.volt,
    marginBottom: 28,
  },
  previewButton: {
    width: '100%',
    marginBottom: 12,
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'center',
    padding: 24,
  },
  menuCard: {
    backgroundColor: colors.raised,
    borderRadius: radius.popup,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  menuTitle: {
    ...text.display,
    fontSize: 22,
    lineHeight: 26,
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  menuOptionText: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    color: colors.chalk,
  },
  removeText: {
    color: colors.danger,
  },
});
