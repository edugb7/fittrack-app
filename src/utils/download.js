import { Platform, Share } from 'react-native';

export const downloadTextFile = async (content, fileName, mimeType = 'application/xml') => {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  }
  await Share.share({ message: content, title: fileName });
  return true;
};

export default downloadTextFile;
