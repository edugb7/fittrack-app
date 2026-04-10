import React, { useEffect, useState } from 'react';
import { View, Text, Button, FlatList, TextInput } from 'react-native';
import { likeActivity, commentActivity, getRanking } from '../services/activityService';

export default function RankingScreen() {
  const [activities, setActivities] = useState([]);
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    loadRanking();
  }, []);

  const loadRanking = async () => {
    const res = await getRanking();
    setActivities(res.data);
  };

  return (
    <FlatList
      data={activities}
      keyExtractor={item => item.id.toString()}
      renderItem={({ item }) => (
        <View style={{ padding: 10, borderBottomWidth: 1 }}>
          <Text>{item.user.email}</Text>
          <Text>Distance: {(item.distance/1000).toFixed(2)} km</Text>
          <Text>Likes: {item.likes.length}</Text>
          <Button title="Like" onPress={async () => {
            await likeActivity(item.id);
            loadRanking();
          }} />

          <TextInput
            placeholder="Comment..."
            value={commentText}
            onChangeText={setCommentText}
          />
          <Button title="Send" onPress={async () => {
            await commentActivity(item.id, commentText);
            setCommentText('');
            loadRanking();
          }} />

          <Text>Comments:</Text>
          {item.comments.map(c => <Text key={c.id}>- {c.user.email}: {c.text}</Text>)}
        </View>
      )}
    />
  );
}