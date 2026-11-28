# Correct but wasteful: walks the shelf from the start, ignoring that it's sorted.
def solve(skus, target):
    for i in range(len(skus)):
        if skus[i] == target:
            return i
    return -1
