const ImagePicker = require('expo-image-picker');
console.log('Keys on ImagePicker:', Object.keys(ImagePicker));
if (ImagePicker.MediaType) {
    console.log('Keys on MediaType:', Object.keys(ImagePicker.MediaType));
} else {
    console.log('MediaType is not exported on the default object');
}
