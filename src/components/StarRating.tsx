import { Star } from 'lucide-react';

interface StarRatingProps {
  average?: string | number;
  votes?: string | number;
}

const StarRating = ({ average, votes }: StarRatingProps) => {
  const numericAverage = Number(average);
  const filledStars = Number.isFinite(numericAverage) ? Math.round(numericAverage) : 0;

  return (
    <div className="flex items-center">
      {[...Array(5)].map((_, index) => (
        <Star
          key={index}
          className={`h-4 w-4 ${index < filledStars ? 'text-yellow-500' : 'text-gray-300'}`}
          fill={index < filledStars ? 'yellow' : 'none'}
        />
      ))}
      {votes !== undefined && (
        <span className="ml-2 text-sm text-muted-foreground">
          ({votes} {Number(votes) === 1 ? 'vote' : 'votes'})
        </span>
      )}
    </div>
  );
};

export default StarRating;
